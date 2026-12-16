from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=30000")
    finally:
        cursor.close()


def enable_sqlite_foreign_keys(target_engine: Engine) -> None:
    """Attach a per-connection listener enforcing SQLite foreign keys and busy timeout."""
    if target_engine.dialect.name != "sqlite":
        return

    if not event.contains(target_engine, "connect", _set_sqlite_pragma):
        event.listen(target_engine, "connect", _set_sqlite_pragma)


def build_engine(database_url: str = settings.database_url) -> Engine:
    is_sqlite = database_url.startswith("sqlite")
    connect_args = {"check_same_thread": False, "timeout": 30} if is_sqlite else {}
    new_engine = create_engine(database_url, connect_args=connect_args, future=True)
    enable_sqlite_foreign_keys(new_engine)
    return new_engine


engine = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    """SQLAlchemy declarative base structured cleanly for SQLite and PostgreSQL."""


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
