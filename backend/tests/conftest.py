from pathlib import Path
import sys
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app import main as app_main
from app.core.rate_limit import login_rate_limiter
from app.database.connection import Base, build_engine, get_db
from app.services.auth_service import create_operator_user
from app.services.facility_service import seed_facilities_if_empty


@pytest.fixture(autouse=True)
def _reset_login_rate_limiter():
    login_rate_limiter.clear()
    yield
    login_rate_limiter.clear()


@pytest.fixture()
def db_session_factory(tmp_path):
    db_file = tmp_path / "test_roadsos.db"
    engine = build_engine(f"sqlite:///{db_file.as_posix()}")
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)
    with TestingSessionLocal() as db:
        seed_facilities_if_empty(db)
    yield TestingSessionLocal
    engine.dispose()


_current_session_factory = None


@pytest.fixture(scope="session")
def _test_client(tmp_path_factory):
    # Isolate lifespan startup cleanly from backend/roadsos.db
    lifespan_db = tmp_path_factory.mktemp("lifespan") / "lifespan_roadsos.db"
    lifespan_engine = build_engine(f"sqlite:///{lifespan_db.as_posix()}")
    LifespanSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=lifespan_engine, future=True
    )
    orig_engine = app_main.engine
    orig_session_local = app_main.SessionLocal
    app_main.engine = lifespan_engine
    app_main.SessionLocal = LifespanSessionLocal

    def override_get_db():
        assert _current_session_factory is not None
        db = _current_session_factory()
        try:
            yield db
        finally:
            db.close()

    app_main.app.dependency_overrides[get_db] = override_get_db
    with TestClient(app_main.app) as test_client:
        yield test_client
    app_main.app.dependency_overrides.clear()
    app_main.engine = orig_engine
    app_main.SessionLocal = orig_session_local
    lifespan_engine.dispose()


@pytest.fixture()
def client(db_session_factory, _test_client):
    global _current_session_factory
    _current_session_factory = db_session_factory
    yield _test_client
    _current_session_factory = None


@pytest.fixture()
def operator_headers(client, db_session_factory):
    with db_session_factory() as db:
        create_operator_user(
            db,
            username="test_operator",
            display_name="Duty Dispatch Operator",
            password="TestOperatorPass!2027",
            role="operator",
        )
    res = client.post(
        "/api/auth/login",
        json={"username": "test_operator", "password": "TestOperatorPass!2027"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client, db_session_factory):
    with db_session_factory() as db:
        create_operator_user(
            db,
            username="test_admin",
            display_name="RoadSOS Command Admin",
            password="TestAdminPass!2027",
            role="admin",
        )
    res = client.post(
        "/api/auth/login",
        json={"username": "test_admin", "password": "TestAdminPass!2027"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
