from fastapi import APIRouter, Cookie, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user, verify_csrf_for_cookie_mutation
from app.core.rate_limit import auth_rate_limit
from app.database.connection import get_db
from app.models.user import User
from app.schemas.auth import AuthTokenResponse, LoginRequest, RegisterRequest, UserPublic
from app.services.auth_service import (
    authenticate_user,
    issue_token_pair,
    register_user,
    revoke_refresh_token,
    rotate_refresh_token,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE_NAME = "knowflow_refresh_token"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/api/v1/auth",
    )


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(auth_rate_limit)],
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    user = register_user(db, payload.full_name, str(payload.email), payload.password)
    access_token, refresh_token, expires_in = issue_token_pair(db, user)
    _set_refresh_cookie(response, refresh_token)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserPublic.model_validate(user),
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    dependencies=[Depends(auth_rate_limit)],
)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    user = authenticate_user(db, str(payload.email), payload.password)
    access_token, refresh_token, expires_in = issue_token_pair(db, user)
    _set_refresh_cookie(response, refresh_token)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserPublic.model_validate(user),
    )


@router.post(
    "/refresh",
    response_model=AuthTokenResponse,
    dependencies=[Depends(auth_rate_limit), Depends(verify_csrf_for_cookie_mutation)],
)
def refresh_session(
    response: Response,
    knowflow_refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    from app.core.exceptions import KnowflowException

    if not knowflow_refresh_token:
        raise KnowflowException(
            code="MISSING_REFRESH_TOKEN",
            message="Refresh session cookie is not present.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    user, access_token, new_refresh, expires_in = rotate_refresh_token(db, knowflow_refresh_token)
    _set_refresh_cookie(response, new_refresh)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserPublic.model_validate(user),
    )


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(verify_csrf_for_cookie_mutation)],
)
def logout(
    response: Response,
    knowflow_refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> dict:
    revoke_refresh_token(db, knowflow_refresh_token)
    settings = get_settings()
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path="/api/v1/auth",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )
    return {"success": True, "message": "Signed out cleanly."}


@router.get("/me", response_model=UserPublic)
def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    return UserPublic.model_validate(current_user)
