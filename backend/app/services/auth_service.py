from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse


class AuthService:
    """Business logic for user registration and authentication."""

    def __init__(self, db: Session) -> None:
        self.repo = UserRepository(db)

    def register(self, payload: RegisterRequest) -> AuthResponse:
        existing = self.repo.get_by_email(payload.email)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )

        # Public registration always creates a normal USER account.
        user = self.repo.create(
            name=payload.name,
            email=payload.email,
            hashed_password=hash_password(payload.password),
            role=UserRole.USER,
        )
        token = create_access_token(subject=user.id, role=user.role.value)
        return AuthResponse(access_token=token, user=UserResponse.model_validate(user))

    def login(self, payload: LoginRequest) -> AuthResponse:
        user = self.repo.get_by_email(payload.email)
        if user is None or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        token = create_access_token(subject=user.id, role=user.role.value)
        return AuthResponse(access_token=token, user=UserResponse.model_validate(user))
