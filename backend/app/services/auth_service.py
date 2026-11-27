from datetime import datetime, timezone
import uuid

from fastapi import status
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import KnowflowException
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import RefreshToken, User


def register_user(db: Session, full_name: str, email: str, password: str) -> User:
    normalized_email = email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing:
        raise KnowflowException(
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
        )

    user = User(
        full_name=full_name.strip(),
        email=normalized_email,
        hashed_password=hash_password(password),
        account_status="active",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    normalized_email = email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if not user or not verify_password(password, user.hashed_password):
        raise KnowflowException(
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    if user.account_status != "active":
        raise KnowflowException(
            code="ACCOUNT_DISABLED",
            message="This account is inactive.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    return user


def issue_token_pair(db: Session, user: User) -> tuple[str, str, int]:
    settings = get_settings()
    access_token = create_access_token(user.id, user.email)
    refresh_token, jti, expires_at = create_refresh_token(user.id)

    db_token = RefreshToken(
        user_id=user.id,
        jti=jti,
        revoked=False,
        expires_at=expires_at,
    )
    db.add(db_token)
    db.commit()
    return access_token, refresh_token, settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60


def rotate_refresh_token(db: Session, raw_refresh_token: str) -> tuple[User, str, str, int]:
    try:
        payload = decode_token(raw_refresh_token, expected_type="refresh")
        user_id = uuid.UUID(payload["sub"])
        jti = payload["jti"]
    except (jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise KnowflowException(
            code="INVALID_REFRESH_TOKEN",
            message="Refresh token is invalid or expired.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    stored = db.scalar(select(RefreshToken).where(RefreshToken.jti == jti))
    if not stored or stored.revoked or stored.expires_at < datetime.now(timezone.utc):
        raise KnowflowException(
            code="REFRESH_TOKEN_REVOKED",
            message="Refresh session has expired or been revoked.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    user = db.get(User, user_id)
    if not user or user.account_status != "active":
        raise KnowflowException(
            code="UNAUTHORIZED",
            message="User account unavailable.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    stored.revoked = True
    db.add(stored)
    db.commit()

    access_token, new_refresh, expires_in = issue_token_pair(db, user)
    return user, access_token, new_refresh, expires_in


def revoke_refresh_token(db: Session, raw_refresh_token: str | None) -> None:
    if not raw_refresh_token:
        return
    try:
        payload = decode_token(raw_refresh_token, expected_type="refresh")
        jti = payload.get("jti")
    except jwt.InvalidTokenError:
        return
    if not jti:
        return
    stored = db.scalar(select(RefreshToken).where(RefreshToken.jti == jti))
    if stored and not stored.revoked:
        stored.revoked = True
        db.add(stored)
        db.commit()
