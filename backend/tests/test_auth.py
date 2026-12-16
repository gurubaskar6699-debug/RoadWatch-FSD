import concurrent.futures
from datetime import datetime, timedelta, timezone
from fastapi import Depends
import jwt
import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings, resolve_signing_secret, settings
from app.core.security import create_access_token, require_role
from app.database.connection import build_engine, enable_sqlite_foreign_keys, engine as app_engine
from app.database.migrations import ensure_database_schema
from app.database.models import DispatchEventModel, DispatchModel, FacilityModel, IncidentModel, OperatorUserModel
from app.main import app
from app.services import auth_service
from app.services.auth_service import create_operator_user


def _seed_operator(db_session_factory, *, username: str, password: str, role: str = "operator", is_active: bool = True):
    with db_session_factory() as db:
        return create_operator_user(
            db,
            username=username,
            display_name=f"Display {username}",
            password=password,
            role=role,
            is_active=is_active,
        )


def test_correct_login_and_me_profile_without_password_hash(client, db_session_factory):
    _seed_operator(db_session_factory, username="op_alpha", password="StrongTestPassword#2027", role="operator")

    res = client.post("/api/auth/login", json={"username": "op_alpha", "password": "StrongTestPassword#2027"})
    assert res.status_code == 200
    body = res.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["operator"]["username"] == "op_alpha"
    assert body["operator"]["role"] == "operator"
    assert "password_hash" not in body["operator"]
    assert "password_hash" not in body

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200
    assert me.json()["username"] == "op_alpha"
    assert "password_hash" not in me.json()


def test_incorrect_password_unknown_username_and_inactive_operator(client, db_session_factory, monkeypatch):
    _seed_operator(db_session_factory, username="op_active", password="CorrectPass!999", role="operator", is_active=True)
    _seed_operator(db_session_factory, username="op_disabled", password="CorrectPass!999", role="operator", is_active=False)

    verify_calls = []
    real_verify = auth_service.verify_password

    def spy_verify(plain: str, hashed: str) -> bool:
        verify_calls.append(hashed)
        return real_verify(plain, hashed)

    monkeypatch.setattr(auth_service, "verify_password", spy_verify)

    bad_pw = client.post("/api/auth/login", json={"username": "op_active", "password": "WrongPassword!111"})
    unknown = client.post("/api/auth/login", json={"username": "no_such_operator", "password": "CorrectPass!999"})
    inactive_login = client.post("/api/auth/login", json={"username": "op_disabled", "password": "CorrectPass!999"})

    assert bad_pw.status_code == unknown.status_code == inactive_login.status_code == 401
    assert bad_pw.json() == unknown.json() == inactive_login.json() == {"detail": "Invalid username or password."}
    # Unknown username must still trigger dummy Argon2id verification
    assert len(verify_calls) == 3

    # Active login then deactivate operator -> existing token must still be rejected
    active_login = client.post("/api/auth/login", json={"username": "op_active", "password": "CorrectPass!999"})
    assert active_login.status_code == 200
    token = active_login.json()["access_token"]
    with db_session_factory() as db:
        op = db.query(OperatorUserModel).filter(OperatorUserModel.username == "op_active").first()
        op.is_active = False
        db.commit()

    deactivated_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert deactivated_me.status_code == 403


def test_tampered_expired_and_invalid_issuer_audience_tokens_rejected(client, db_session_factory):
    op = _seed_operator(db_session_factory, username="op_jwt", password="JwtTestPassword!2027")

    login = client.post("/api/auth/login", json={"username": "op_jwt", "password": "JwtTestPassword!2027"})
    valid_token = login.json()["access_token"]
    claims = jwt.decode(
        valid_token,
        resolve_signing_secret(settings),
        algorithms=["HS256"],
        issuer=settings.auth_token_issuer,
        audience=settings.auth_token_audience,
    )
    sid = claims["sid"]

    # 1. Tampered signature
    tampered = valid_token[:-4] + ("AAAA" if not valid_token.endswith("AAAA") else "BBBB")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {tampered}"}).status_code == 401

    # 2. Alg=none attack
    none_token = jwt.encode(claims, key="", algorithm="none")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {none_token}"}).status_code == 401

    # 3. Expired token
    expired_token, _ = create_access_token(
        operator=op,
        session_id=sid,
        expires_delta=timedelta(minutes=-5),
    )
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code == 401

    # 4. Wrong issuer
    bad_iss_settings = Settings(auth_token_issuer="wrong-issuer", auth_token_audience=settings.auth_token_audience)
    bad_iss_token, _ = create_access_token(operator=op, session_id=sid, target_settings=bad_iss_settings)
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_iss_token}"}).status_code == 401

    # 5. Wrong audience
    bad_aud_settings = Settings(auth_token_issuer=settings.auth_token_issuer, auth_token_audience="wrong-audience")
    bad_aud_token, _ = create_access_token(operator=op, session_id=sid, target_settings=bad_aud_settings)
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_aud_token}"}).status_code == 401


def test_session_scoped_logout_revokes_only_current_session(client, db_session_factory):
    _seed_operator(db_session_factory, username="op_multi", password="MultiSessionPass!2027")

    login_1 = client.post("/api/auth/login", json={"username": "op_multi", "password": "MultiSessionPass!2027"})
    login_2 = client.post("/api/auth/login", json={"username": "op_multi", "password": "MultiSessionPass!2027"})
    token_1 = login_1.json()["access_token"]
    token_2 = login_2.json()["access_token"]
    assert token_1 != token_2

    # Logout session 1 only
    out_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token_1}"})
    assert out_res.status_code == 200
    assert out_res.json()["status"] == "logged_out"

    # Session 1 is revoked, session 2 remains valid
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_1}"}).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_2}"}).status_code == 200


def test_operator_and_admin_role_identification(client, db_session_factory):
    _seed_operator(db_session_factory, username="role_op", password="RoleTestPass!2027", role="operator")
    _seed_operator(db_session_factory, username="role_adm", password="RoleTestPass!2027", role="admin")

    op_token = client.post("/api/auth/login", json={"username": "role_op", "password": "RoleTestPass!2027"}).json()["access_token"]
    adm_token = client.post("/api/auth/login", json={"username": "role_adm", "password": "RoleTestPass!2027"}).json()["access_token"]

    # Temporary test-only route exercising require_role without changing production routes
    @app.get("/api/auth/_test_admin_only")
    def _admin_only(op: OperatorUserModel = Depends(require_role("admin"))):
        return {"username": op.username, "role": op.role}

    try:
        assert client.get("/api/auth/_test_admin_only").status_code == 401
        assert client.get("/api/auth/_test_admin_only", headers={"Authorization": f"Bearer {op_token}"}).status_code == 403
        adm_res = client.get("/api/auth/_test_admin_only", headers={"Authorization": f"Bearer {adm_token}"})
        assert adm_res.status_code == 200
        assert adm_res.json() == {"username": "role_adm", "role": "admin"}
    finally:
        app.router.routes = [r for r in app.router.routes if getattr(r, "path", None) != "/api/auth/_test_admin_only"]


def test_production_config_rejects_missing_and_weak_secrets():
    with pytest.raises(ValueError):
        resolve_signing_secret(Settings(app_env="production", auth_secret_key=None))
    with pytest.raises(ValueError):
        resolve_signing_secret(Settings(app_env="production", auth_secret_key="too-short"))
    with pytest.raises(ValueError):
        resolve_signing_secret(Settings(app_env="production", auth_secret_key="changeme"))

    strong = Settings(
        app_env="production",
        auth_secret_key="a9F!x7P2kL8mQ4zW6rT1vY5bN3cD0gH9jK",
    )
    assert resolve_signing_secret(strong) == "a9F!x7P2kL8mQ4zW6rT1vY5bN3cD0gH9jK"


def test_existing_legacy_database_migration_preserves_all_records(tmp_path):
    legacy_db = tmp_path / "legacy_roadsos.db"
    engine = build_engine(f"sqlite:///{legacy_db.as_posix()}")

    # Construct a legacy database without operators, operator_sessions, or schema_migrations
    legacy_tables = [
        IncidentModel.__table__,
        FacilityModel.__table__,
        DispatchModel.__table__,
        DispatchEventModel.__table__,
    ]
    for tbl in legacy_tables:
        tbl.create(bind=engine)

    LegacySession = sessionmaker(bind=engine, future=True)
    with LegacySession() as db:
        db.add(
            IncidentModel(
                id="INC-LEGACY-001",
                incident_type="collision",
                latitude=12.9716,
                longitude=77.5946,
                location_label="Legacy MG Road Incident",
                description="Pre-existing SQLite incident before auth upgrade.",
                reported_injury_severity="severe",
                people_involved=2,
                road_blockage="partial_lane",
                immediate_hazards=["fuel_leak"],
                priority="CRITICAL",
                status="escalated",
                is_simulated=False,
                created_at=datetime.now(timezone.utc),
            )
        )
        db.add(
            FacilityModel(
                id="FAC-LEGACY-01",
                name="Legacy Sample Hospital",
                facility_type="hospital",
                latitude=12.975,
                longitude=77.601,
                area="MG Road",
                capabilities=["Emergency"],
                availability_status="Unknown",
                data_source="Legacy Seed",
                is_sample_data=True,
                phone_display="080-0000-0001",
            )
        )
        db.add(
            DispatchModel(
                id="SOS-2026-501",
                incident_id="INC-LEGACY-001",
                facility_id="FAC-LEGACY-01",
                current_stage="Triage",
                current_stage_index=1,
                status="active",
                is_simulated=False,
                human_confirmed=True,
                confirmed_by="Legacy Operator",
                route_source="osrm",
            )
        )
        db.add(
            DispatchEventModel(
                dispatch_id="SOS-2026-501",
                stage="SOS Triggered",
                event_note="Legacy audit event.",
            )
        )
        db.commit()

    assert "operators" not in set(inspect(engine).get_table_names())

    # Run safe migration twice to verify idempotency and preservation
    applied_first = ensure_database_schema(engine)
    applied_second = ensure_database_schema(engine)
    assert "0004_operator_auth_tables" in applied_first
    assert applied_second == []

    tables_after = set(inspect(engine).get_table_names())
    assert {"operators", "operator_sessions", "schema_migrations"}.issubset(tables_after)

    with LegacySession() as db:
        assert db.execute(text("SELECT COUNT(*) FROM incidents")).scalar() == 1
        assert db.execute(text("SELECT COUNT(*) FROM facilities")).scalar() == 1
        assert db.execute(text("SELECT COUNT(*) FROM dispatches")).scalar() == 1
        assert db.execute(text("SELECT COUNT(*) FROM dispatch_events")).scalar() == 1

        # Verify newly migrated operators table functions normally
        op = create_operator_user(
            db,
            username="post_migration_op",
            display_name="Post Migration Op",
            password="MigrationTestPassword!2027",
            role="operator",
        )
        assert op.username == "post_migration_op"

    engine.dispose()


def test_sqlite_foreign_key_enforcement_and_cascade_cleanup(tmp_path):
    # Application engine enforces PRAGMA foreign_keys=ON when SQLite is configured
    if app_engine.dialect.name == "sqlite":
        with app_engine.connect() as conn:
            assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1

    fk_db = tmp_path / "fk_test.db"
    test_engine = build_engine(f"sqlite:///{fk_db.as_posix()}")
    ensure_database_schema(test_engine)

    with test_engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1

    SessionFactory = sessionmaker(bind=test_engine, future=True)
    with SessionFactory() as db:
        op = create_operator_user(
            db,
            username="fk_op",
            display_name="FK Operator",
            password="ForeignKeyPass!2027",
        )
        db.execute(
            text(
                "INSERT INTO operator_sessions (id, operator_id, issued_at, expires_at) "
                "VALUES (:id, :op_id, :ts, :exp)"
            ),
            {
                "id": "SES-FK-001",
                "op_id": op.id,
                "ts": datetime.now(timezone.utc),
                "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
            },
        )
        db.commit()

        # Orphan session insertion must fail under SQLite FK enforcement
        with pytest.raises(IntegrityError):
            db.execute(
                text(
                    "INSERT INTO operator_sessions (id, operator_id, issued_at, expires_at) "
                    "VALUES ('SES-ORPHAN', 'OPR-DOES-NOT-EXIST', :ts, :exp)"
                ),
                {
                    "ts": datetime.now(timezone.utc),
                    "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
                },
            )
            db.commit()
        db.rollback()

        # Deleting operator via raw SQL must cascade-delete sessions without leaving orphans
        db.execute(text("DELETE FROM operators WHERE id = :id"), {"id": op.id})
        db.commit()
        remaining = db.execute(text("SELECT COUNT(*) FROM operator_sessions")).scalar()
        assert remaining == 0

    test_engine.dispose()


def test_concurrent_schema_migration_and_partial_recovery(tmp_path):
    # Repeat concurrent startup 5 times across isolated SQLite files
    for rep in range(5):
        db_file = tmp_path / f"concurrent_{rep}.db"
        db_url = f"sqlite:///{db_file.as_posix()}"

        def _worker():
            worker_engine = build_engine(db_url)
            try:
                return ensure_database_schema(worker_engine)
            finally:
                worker_engine.dispose()

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            fut_a = pool.submit(_worker)
            fut_b = pool.submit(_worker)
            res_a = fut_a.result()
            res_b = fut_b.result()

        # Both succeed without error, and repeated run produces no new migrations
        assert len(res_a) + len(res_b) == 4
        verify_engine = build_engine(db_url)
        assert ensure_database_schema(verify_engine) == []
        with verify_engine.connect() as conn:
            mig_count = conn.execute(text("SELECT COUNT(*) FROM schema_migrations")).scalar()
            assert mig_count == 4
        verify_engine.dispose()

    # Partial migration recovery: operators table missing token_version & is_active
    partial_db = tmp_path / "partial_recovery.db"
    partial_engine = build_engine(f"sqlite:///{partial_db.as_posix()}")
    with partial_engine.begin() as conn:
        conn.execute(
            text(
                """CREATE TABLE operators (
                    id VARCHAR(64) PRIMARY KEY,
                    username VARCHAR(64) NOT NULL UNIQUE,
                    display_name VARCHAR(120) NOT NULL,
                    role VARCHAR(32) NOT NULL,
                    password_hash VARCHAR(255) NOT NULL,
                    created_at DATETIME NOT NULL
                )"""
            )
        )
    applied = ensure_database_schema(partial_engine)
    assert "0002_operators_token_version" in applied
    assert "0003_operators_is_active" in applied
    cols = {col["name"] for col in inspect(partial_engine).get_columns("operators")}
    assert {"token_version", "is_active"}.issubset(cols)
    partial_engine.dispose()


def test_sqlite_listener_idempotency_and_non_sqlite_safety(tmp_path):
    raw_db = tmp_path / "listener_idempotent.db"
    raw_engine = create_engine(
        f"sqlite:///{raw_db.as_posix()}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    listeners_initial = len(raw_engine.pool.dispatch.connect.listeners)

    # 1. First call registers exactly one connect listener and enables FK + busy_timeout
    enable_sqlite_foreign_keys(raw_engine)
    listeners_after_one = len(raw_engine.pool.dispatch.connect.listeners)
    assert listeners_after_one == listeners_initial + 1

    # 2. Repeated calls must not register duplicate connect listeners
    enable_sqlite_foreign_keys(raw_engine)
    enable_sqlite_foreign_keys(raw_engine)
    listeners_after_repeat = len(raw_engine.pool.dispatch.connect.listeners)
    assert listeners_after_repeat == listeners_after_one

    # 3 & 4. Newly opened connections enforce foreign_keys=1 and busy_timeout=30000
    with raw_engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert conn.execute(text("PRAGMA busy_timeout")).scalar() == 30000

    raw_engine.dispose()

    # 5. Non-SQLite engines exit early without modifying listeners or calling event.contains
    class _FakeNonSqliteDialect:
        name = "postgresql"

    class _FakePoolDispatch:
        def __init__(self):
            self.listeners = []

    class _FakePool:
        def __init__(self):
            self.dispatch = type("D", (), {"connect": _FakePoolDispatch()})()

    class _FakeNonSqliteEngine:
        dialect = _FakeNonSqliteDialect()
        pool = _FakePool()

    fake_pg = _FakeNonSqliteEngine()
    enable_sqlite_foreign_keys(fake_pg)
    enable_sqlite_foreign_keys(fake_pg)
    assert len(fake_pg.pool.dispatch.connect.listeners) == 0


def test_login_rate_limit_threshold_retry_after_and_success_reset(client, db_session_factory, monkeypatch):
    _seed_operator(db_session_factory, username="op_limited", password="CorrectLimitPass!2027")
    monkeypatch.setattr(settings, "login_rate_limit_max_attempts", 5)
    monkeypatch.setattr(settings, "login_rate_limit_window_seconds", 900)
    monkeypatch.setattr(settings, "login_ip_rate_limit_max_attempts", 20)

    # First 5 failed attempts return generic 401
    for attempt in range(5):
        variant_username = "op_limited" if attempt % 2 == 0 else " OP_LIMITED "
        res = client.post(
            "/api/auth/login",
            headers={"X-Forwarded-For": f"10.0.0.{attempt + 1}"},
            json={"username": variant_username, "password": "WrongPassword!999"},
        )
        assert res.status_code == 401
        assert res.json() == {"detail": "Invalid username or password."}

    # 6th attempt (even with spoofed X-Forwarded-For or correct password) is blocked with 429 + Retry-After
    blocked = client.post(
        "/api/auth/login",
        headers={"X-Forwarded-For": "203.0.113.99"},
        json={"username": "op_limited", "password": "CorrectLimitPass!2027"},
    )
    assert blocked.status_code == 429
    assert blocked.json() == {"detail": "Too many failed login attempts. Please try again later."}
    retry_after = int(blocked.headers["Retry-After"])
    assert 1 <= retry_after <= 900

    # Different user on same IP succeeds (below IP-level limit) and resets its own counter on success
    _seed_operator(db_session_factory, username="op_other", password="OtherUserPass!2027")
    for _ in range(4):
        assert (
            client.post(
                "/api/auth/login",
                json={"username": "op_other", "password": "WrongPassword!999"},
            ).status_code
            == 401
        )
    ok_res = client.post(
        "/api/auth/login",
        json={"username": "op_other", "password": "OtherUserPass!2027"},
    )
    assert ok_res.status_code == 200

    # After successful login cleared op_other's counter, 4 more failures + 1 success still work
    for _ in range(4):
        assert (
            client.post(
                "/api/auth/login",
                json={"username": "op_other", "password": "WrongPassword!999"},
            ).status_code
            == 401
        )
    ok_again = client.post(
        "/api/auth/login",
        json={"username": "op_other", "password": "OtherUserPass!2027"},
    )
    assert ok_again.status_code == 200


def test_login_rate_limit_unknown_username_and_ip_rotation_protection(client, db_session_factory, monkeypatch):
    monkeypatch.setattr(settings, "login_rate_limit_max_attempts", 5)
    monkeypatch.setattr(settings, "login_ip_rate_limit_max_attempts", 7)
    monkeypatch.setattr(settings, "login_ip_rate_limit_window_seconds", 900)

    # Unknown username hits per-(ip, username) limit with identical 401/429 responses
    for _ in range(5):
        res = client.post(
            "/api/auth/login",
            json={"username": "ghost_operator", "password": "SomePassword!123"},
        )
        assert res.status_code == 401
        assert res.json() == {"detail": "Invalid username or password."}

    unknown_blocked = client.post(
        "/api/auth/login",
        json={"username": "ghost_operator", "password": "SomePassword!123"},
    )
    assert unknown_blocked.status_code == 429
    assert unknown_blocked.json() == {"detail": "Too many failed login attempts. Please try again later."}
    assert int(unknown_blocked.headers["Retry-After"]) >= 1

    # Rotating usernames from the same IP hits the IP-level limit (7 total IP failures -> 5 above + 2 more)
    for idx in range(2):
        rot = client.post(
            "/api/auth/login",
            json={"username": f"rotated_user_{idx}", "password": "SomePassword!123"},
        )
        assert rot.status_code == 401

    ip_blocked = client.post(
        "/api/auth/login",
        json={"username": "rotated_user_fresh", "password": "SomePassword!123"},
    )
    assert ip_blocked.status_code == 429
    assert int(ip_blocked.headers["Retry-After"]) >= 1


def test_login_rate_limit_window_expiry_and_bounded_cleanup():
    from app.core.rate_limit import LoginRateLimiter

    fake_now = [1000.0]
    limiter = LoginRateLimiter(clock=lambda: fake_now[0], max_tracked_keys=100)
    cfg = Settings(
        login_rate_limit_max_attempts=3,
        login_rate_limit_window_seconds=60,
        login_ip_rate_limit_max_attempts=10,
        login_ip_rate_limit_window_seconds=60,
    )

    for _ in range(3):
        assert limiter.record_failure(client_ip="192.0.2.10", username="op_expire", target_settings=cfg).allowed

    blocked = limiter.check_allowed(client_ip="192.0.2.10", username="op_expire", target_settings=cfg)
    assert blocked.allowed is False
    assert blocked.retry_after_seconds == 60

    # Advance 25 seconds: Retry-After decreases accurately
    fake_now[0] += 25.0
    mid = limiter.check_allowed(client_ip="192.0.2.10", username="op_expire", target_settings=cfg)
    assert mid.allowed is False
    assert mid.retry_after_seconds == 35

    # Advance past 60s window: expired record is pruned and access is restored (no permanent lockout)
    fake_now[0] += 36.0
    recovered = limiter.check_allowed(client_ip="192.0.2.10", username="op_expire", target_settings=cfg)
    assert recovered.allowed is True
    assert limiter.bucket_counts() == (0, 0)

    # Bounded growth check: adding > max_tracked_keys entries caps memory cleanly
    for idx in range(150):
        limiter.record_failure(client_ip=f"198.51.100.{idx % 250}", username=f"user_{idx}", target_settings=cfg)
    user_ip_count, ip_count = limiter.bucket_counts()
    assert user_ip_count <= 100
    assert ip_count <= 100


def test_login_rate_limit_concurrency_prevents_bypass(client, db_session_factory, monkeypatch):
    from fastapi import HTTPException
    from app.schemas.auth import LoginRequest
    from app.services.auth_service import authenticate_operator

    _seed_operator(db_session_factory, username="op_concurrent", password="ConcurrentPass!2027")
    monkeypatch.setattr(settings, "login_rate_limit_max_attempts", 5)
    monkeypatch.setattr(settings, "login_rate_limit_window_seconds", 900)
    monkeypatch.setattr(settings, "login_ip_rate_limit_max_attempts", 50)

    def _attempt_wrong_login(_idx: int) -> int:
        with db_session_factory() as db:
            try:
                authenticate_operator(
                    db=db,
                    payload=LoginRequest(username="op_concurrent", password="WrongPassword!000"),
                    client_ip="192.0.2.55",
                )
                return 200
            except HTTPException as exc:
                return exc.status_code

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        statuses = list(pool.map(_attempt_wrong_login, range(10)))

    assert statuses.count(401) == 5
    assert statuses.count(429) == 5


def test_login_rate_limit_protects_blocked_buckets_and_fails_closed_at_capacity(
    client, db_session_factory, monkeypatch
):
    from app.core.rate_limit import LoginRateLimiter, login_rate_limiter

    fake_now = [1000.0]
    limiter = LoginRateLimiter(clock=lambda: fake_now[0], max_tracked_keys=10)
    cfg = Settings(
        login_rate_limit_max_attempts=2,
        login_rate_limit_window_seconds=60,
        login_ip_rate_limit_max_attempts=3,
        login_ip_rate_limit_window_seconds=60,
    )

    # 1. Blocked username/IP bucket survives unblocked capacity pressure
    for _ in range(2):
        assert limiter.record_failure(client_ip="192.0.2.1", username="protected_user", target_settings=cfg).allowed
    assert limiter.check_allowed(client_ip="192.0.2.1", username="protected_user", target_settings=cfg).allowed is False

    # 2. Blocked IP-wide bucket survives unblocked capacity pressure
    for idx in range(3):
        assert limiter.record_failure(client_ip="192.0.2.2", username=f"u_{idx}", target_settings=cfg).allowed
    assert limiter.check_allowed(client_ip="192.0.2.2", username="fresh_u", target_settings=cfg).allowed is False

    # 3. Flood 30 unblocked keys: unblocked entries are evicted safely, while both protected buckets survive
    for idx in range(30):
        res = limiter.record_failure(
            client_ip=f"198.51.100.{idx + 10}",
            username=f"flood_{idx}",
            target_settings=cfg,
        )
        assert res.allowed is True

    assert limiter.check_allowed(client_ip="192.0.2.1", username="protected_user", target_settings=cfg).allowed is False
    assert limiter.check_allowed(client_ip="192.0.2.2", username="fresh_u", target_settings=cfg).allowed is False
    user_cnt, ip_cnt = limiter.bucket_counts()
    assert user_cnt <= 10
    assert ip_cnt <= 10

    # 4. Fill every slot with protected blocked buckets -> new login fails closed with 429 + Retry-After
    limiter.clear()
    for idx in range(10):
        for _ in range(2):
            assert limiter.record_failure(
                client_ip=f"203.0.113.{idx + 1}",
                username=f"locked_{idx}",
                target_settings=cfg,
            ).allowed

    # Both check_allowed and record_failure fail closed with positive retry_after_seconds
    chk_full = limiter.check_allowed(client_ip="203.0.113.250", username="innocent_user", target_settings=cfg)
    assert chk_full.allowed is False
    assert 1 <= chk_full.retry_after_seconds <= 60
    rec_full = limiter.record_failure(client_ip="203.0.113.250", username="innocent_user", target_settings=cfg)
    assert rec_full.allowed is False
    assert 1 <= rec_full.retry_after_seconds <= 60

    # End-to-end HTTP 429 check on POST /api/auth/login when global limiter is full of protected buckets
    _seed_operator(db_session_factory, username="op_cap_full", password="CapFullPass!2027")
    monkeypatch.setattr(settings, "login_rate_limit_max_attempts", 2)
    monkeypatch.setattr(settings, "login_rate_limit_window_seconds", 900)
    monkeypatch.setattr(settings, "login_ip_rate_limit_max_attempts", 20)
    monkeypatch.setattr(login_rate_limiter, "_max_tracked_keys", 10)
    try:
        for idx in range(10):
            for _ in range(2):
                assert login_rate_limiter.record_failure(
                    client_ip=f"198.18.0.{idx + 1}",
                    username=f"api_locked_{idx}",
                ).allowed
        api_res = client.post(
            "/api/auth/login",
            json={"username": "op_cap_full", "password": "CapFullPass!2027"},
        )
        assert api_res.status_code == 429
        assert int(api_res.headers["Retry-After"]) >= 1
    finally:
        monkeypatch.setattr(login_rate_limiter, "_max_tracked_keys", 10_000)

    # 5. Expired entries are cleaned up before capacity rejection
    fake_now[0] += 61.0
    recovered = limiter.check_allowed(client_ip="203.0.113.250", username="innocent_user", target_settings=cfg)
    assert recovered.allowed is True
    assert limiter.bucket_counts() == (0, 0)


def test_login_rate_limit_concurrent_capacity_exhaustion_cannot_bypass():
    from app.core.rate_limit import LoginRateLimiter

    limiter = LoginRateLimiter(max_tracked_keys=10)
    cfg = Settings(
        login_rate_limit_max_attempts=2,
        login_rate_limit_window_seconds=300,
        login_ip_rate_limit_max_attempts=5,
        login_ip_rate_limit_window_seconds=300,
    )

    # Pre-block 9 distinct (ip, user) buckets
    for idx in range(9):
        for _ in range(2):
            assert limiter.record_failure(
                client_ip=f"192.0.2.{idx + 10}",
                username=f"conc_locked_{idx}",
                target_settings=cfg,
            ).allowed

    # Remaining 1 slot can accept at most 2 failures for 1 key; remaining concurrent attempts must fail closed
    def _flood(idx: int) -> bool:
        return limiter.record_failure(
            client_ip=f"198.51.100.{idx + 1}",
            username="conc_attacker",
            target_settings=cfg,
        ).allowed

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(_flood, range(20)))

    # All 9 pre-blocked buckets must still be blocked, and total tracked keys never exceed 10
    for idx in range(9):
        assert limiter.check_allowed(
            client_ip=f"192.0.2.{idx + 10}",
            username=f"conc_locked_{idx}",
            target_settings=cfg,
        ).allowed is False

    user_cnt, ip_cnt = limiter.bucket_counts()
    assert user_cnt <= 10
    assert ip_cnt <= 10

    # Once all 10 slots are blocked, 12 concurrent requests must all fail closed (0 allowed)
    limiter.clear()
    for idx in range(10):
        for _ in range(2):
            assert limiter.record_failure(
                client_ip=f"192.0.2.{idx + 10}",
                username=f"conc_locked_{idx}",
                target_settings=cfg,
            ).allowed

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        results_full = list(pool.map(_flood, range(12)))
    assert results_full == [False] * 12
    assert limiter.bucket_counts() == (10, 10)
