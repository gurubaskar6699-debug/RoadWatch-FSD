from datetime import datetime, timezone
import time
from sqlalchemy import inspect, text
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import IntegrityError, OperationalError

from app.database.connection import Base
from app.database.models import SchemaMigrationModel


ADDITIVE_COLUMN_MIGRATIONS: tuple[tuple[str, str, str, str], ...] = (
    (
        "0002_operators_token_version",
        "operators",
        "token_version",
        "ALTER TABLE operators ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1",
    ),
    (
        "0003_operators_is_active",
        "operators",
        "is_active",
        "ALTER TABLE operators ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1",
    ),
)

_SQLITE_LOCK_RETRIES = 25
_SQLITE_LOCK_RETRY_DELAY = 0.05


def _record_migration_idempotent(conn: Connection, migration_id: str, dialect_name: str) -> bool:
    exists = conn.execute(
        text("SELECT 1 FROM schema_migrations WHERE id = :id"),
        {"id": migration_id},
    ).first()
    if exists is not None:
        return False

    now = datetime.now(timezone.utc)
    if dialect_name == "sqlite":
        stmt = (
            sqlite_insert(SchemaMigrationModel)
            .values(id=migration_id, applied_at=now)
            .on_conflict_do_nothing(index_elements=["id"])
        )
        res = conn.execute(stmt)
        return (res.rowcount or 0) > 0

    try:
        with conn.begin_nested():
            conn.execute(
                SchemaMigrationModel.__table__.insert().values(id=migration_id, applied_at=now)
            )
        return True
    except IntegrityError:
        return False


def _apply_migrations_on_connection(conn: Connection, dialect_name: str) -> list[str]:
    Base.metadata.create_all(bind=conn, checkfirst=True)

    inspector = inspect(conn)
    existing_tables = set(inspector.get_table_names())
    applied_now: list[str] = []

    if _record_migration_idempotent(conn, "0001_initial_emergency_schema", dialect_name):
        applied_now.append("0001_initial_emergency_schema")

    for migration_id, table_name, column_name, ddl in ADDITIVE_COLUMN_MIGRATIONS:
        if table_name not in existing_tables:
            continue
        columns = {col["name"] for col in inspector.get_columns(table_name)}
        if column_name not in columns:
            try:
                conn.execute(text(ddl))
            except OperationalError as exc:
                if "duplicate column name" not in str(exc).lower():
                    raise
        if _record_migration_idempotent(conn, migration_id, dialect_name):
            applied_now.append(migration_id)

    refreshed_tables = set(inspect(conn).get_table_names())
    if {"operators", "operator_sessions"}.issubset(refreshed_tables):
        if _record_migration_idempotent(conn, "0004_operator_auth_tables", dialect_name):
            applied_now.append("0004_operator_auth_tables")

    return applied_now


def ensure_database_schema(target_engine: Engine) -> list[str]:
    """
    Safely initialize new tables and apply additive non-destructive column migrations.
    Uses SQLite database-level BEGIN IMMEDIATE serialization so simultaneous threads or
    Uvicorn worker processes cannot race on DDL or schema_migrations inserts.
    """
    dialect_name = target_engine.dialect.name
    if dialect_name != "sqlite":
        with target_engine.begin() as conn:
            return _apply_migrations_on_connection(conn, dialect_name)

    last_lock_error: OperationalError | None = None
    for attempt in range(_SQLITE_LOCK_RETRIES):
        with target_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
            try:
                conn.exec_driver_sql("BEGIN IMMEDIATE")
            except OperationalError as exc:
                msg = str(exc).lower()
                if "locked" in msg or "busy" in msg:
                    last_lock_error = exc
                    time.sleep(_SQLITE_LOCK_RETRY_DELAY * (1 + attempt * 0.2))
                    continue
                raise

            try:
                applied = _apply_migrations_on_connection(conn, dialect_name)
                conn.exec_driver_sql("COMMIT")
                return applied
            except Exception:
                try:
                    conn.exec_driver_sql("ROLLBACK")
                except Exception:
                    pass
                raise

    if last_lock_error is not None:
        raise last_lock_error
    return []
