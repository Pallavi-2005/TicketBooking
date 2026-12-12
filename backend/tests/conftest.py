from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

import app.models  # noqa: F401
from app.core.config import get_settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app as fastapi_app

settings = get_settings()

# Safety guard: never run tests against the primary application database
if settings.test_database_url == settings.database_url:
    raise RuntimeError(
        "TEST_DATABASE_URL must be different from DATABASE_URL to protect application data."
    )

test_engine = create_engine(settings.test_database_url, pool_pre_ping=True)
TestingSessionLocal = sessionmaker(
    bind=test_engine, autocommit=False, autoflush=False, expire_on_commit=False
)


@pytest.fixture(scope="session", autouse=True)
def setup_test_database() -> Generator[None, None, None]:
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables() -> Generator[None, None, None]:
    yield
    with test_engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE"))


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    fastapi_app.dependency_overrides[get_db] = override_get_db
    with TestClient(fastapi_app) as test_client:
        yield test_client
    fastapi_app.dependency_overrides.clear()


@pytest.fixture
def user_token(client: TestClient) -> str:
    resp = client.post(
        "/api/auth/register",
        json={
            "name": "Regular User",
            "email": "user@example.com",
            "password": "UserPass!123",
        },
    )
    assert resp.status_code == 201
    return resp.json()["access_token"]


@pytest.fixture
def user_headers(user_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {user_token}"}


@pytest.fixture
def admin_headers(client: TestClient, db_session: Session) -> dict[str, str]:
    from scripts.seed_admin import seed_admin_user

    seed_admin_user(
        db_session,
        name="Test Admin",
        email="admin@example.com",
        password="AdminPass!123",
    )
    resp = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminPass!123"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
