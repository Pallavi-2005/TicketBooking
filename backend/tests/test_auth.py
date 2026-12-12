from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User, UserRole


def test_register_user_success(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Johnson",
            "email": "alice@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["name"] == "Alice Johnson"
    assert data["user"]["role"] == "USER"
    assert "hashed_password" not in data["user"]
    assert "password" not in data["user"]
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_register_prevents_admin_role_escalation(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Mallory",
            "email": "mallory@example.com",
            "password": "StrongPassword123!",
            "role": "ADMIN",
        },
    )
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "USER"


def test_register_duplicate_email_fails(client: TestClient) -> None:
    payload = {
        "name": "Bob Smith",
        "email": "bob@example.com",
        "password": "StrongPassword123!",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload)
    assert second.status_code == 409


def test_password_is_securely_hashed(client: TestClient, db_session: Session) -> None:
    raw_password = "MySecretPassword99!"
    client.post(
        "/api/auth/register",
        json={
            "name": "Charlie",
            "email": "charlie@example.com",
            "password": raw_password,
        },
    )
    user = db_session.scalar(select(User).where(User.email == "charlie@example.com"))
    assert user is not None
    assert user.hashed_password != raw_password
    assert user.hashed_password.startswith("$argon2")


def test_login_success_and_invalid_credentials(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "name": "Dana",
            "email": "dana@example.com",
            "password": "ValidPassword123!",
        },
    )

    ok_resp = client.post(
        "/api/auth/login",
        json={"email": "dana@example.com", "password": "ValidPassword123!"},
    )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert "access_token" in body
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "dana@example.com"

    bad_pw = client.post(
        "/api/auth/login",
        json={"email": "dana@example.com", "password": "WrongPassword!"},
    )
    assert bad_pw.status_code == 401

    bad_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "ValidPassword123!"},
    )
    assert bad_email.status_code == 401


def test_missing_or_invalid_jwt_rejected(client: TestClient) -> None:
    missing = client.get("/api/auth/me")
    assert missing.status_code == 401

    invalid = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer not.a.valid.jwt"},
    )
    assert invalid.status_code == 401


def test_seed_admin_is_idempotent(db_session: Session) -> None:
    from scripts.seed_admin import seed_admin_user

    admin1 = seed_admin_user(
        db_session,
        name="Admin One",
        email="admin@example.com",
        password="AdminPassword!123",
    )
    admin2 = seed_admin_user(
        db_session,
        name="Admin One",
        email="admin@example.com",
        password="AdminPassword!123",
    )
    assert admin1.id == admin2.id
    assert admin1.role == UserRole.ADMIN
