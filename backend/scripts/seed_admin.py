"""Idempotent administrator seeding script."""

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User, UserRole
from app.repositories.user_repository import UserRepository


def seed_admin_user(
    db: Session,
    *,
    name: str,
    email: str,
    password: str,
) -> User:
    """Create the initial administrator user if it does not already exist."""
    if not email or not password:
        raise ValueError(
            "ADMIN_EMAIL and ADMIN_PASSWORD must be provided via environment variables."
        )

    repo = UserRepository(db)
    existing = repo.get_by_email(email)
    if existing is not None:
        if existing.role != UserRole.ADMIN:
            existing.role = UserRole.ADMIN
            db.commit()
            db.refresh(existing)
        return existing

    return repo.create(
        name=name,
        email=email,
        hashed_password=hash_password(password),
        role=UserRole.ADMIN,
    )


def main() -> None:
    settings = get_settings()
    db = SessionLocal()
    try:
        admin = seed_admin_user(
            db,
            name=settings.admin_name,
            email=settings.admin_email,
            password=settings.admin_password,
        )
        print(f"Administrator ready: {admin.email} (id={admin.id}, role={admin.role.value})")
    finally:
        db.close()


if __name__ == "__main__":
    main()
