from datetime import datetime, timezone
import uuid
from fastapi import Depends, Header, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import KnowflowException
from app.core.security import decode_token
from app.database.connection import get_db
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise KnowflowException(
            code="UNAUTHORIZED",
            message="Authentication credentials were not provided.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    try:
        payload = decode_token(credentials.credentials, expected_type="access")
        user_id = uuid.UUID(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise KnowflowException(
            code="INVALID_TOKEN",
            message="Invalid or expired access token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    user = db.get(User, user_id)
    if not user or user.account_status != "active":
        raise KnowflowException(
            code="UNAUTHORIZED",
            message="User account not found or inactive.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return user


def verify_csrf_for_cookie_mutation(
    request: Request,
    x_requested_with: str | None = Header(default=None),
) -> None:
    """Protect cookie-based refresh/logout routes against CSRF attacks."""
    settings = get_settings()
    origin = request.headers.get("origin")
    if origin and origin not in settings.cors_origins_list:
        raise KnowflowException(
            code="CSRF_ORIGIN_MISMATCH",
            message="Request origin is not permitted.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    if x_requested_with != "XMLHttpRequest":
        raise KnowflowException(
            code="CSRF_HEADER_MISSING",
            message="Missing required X-Requested-With header.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
