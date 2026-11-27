from functools import lru_cache
from pathlib import Path
import secrets
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "KNOWFLOW AI API"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    DATABASE_URL: str = "postgresql+psycopg://knowflow:knowflow_password@localhost:5432/knowflow_ai"

    # Ephemeral runtime fallback only when unset in dev; production should always provide JWT_SECRET_KEY
    JWT_SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    GEMINI_API_KEY: str = ""
    GEMINI_TEXT_MODEL: str = "gemini-4-hydrogen"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-2"
    AI_REQUEST_TIMEOUT_SECONDS: int = 45
    AI_MAX_RETRIES: int = 2

    STORAGE_BACKEND: str = "local"
    LOCAL_STORAGE_DIR: str = "./storage"
    MAX_UPLOAD_SIZE_MB: int = 25

    ENABLE_OCR: bool = False
    TESSERACT_CMD: str = ""
    ENABLE_VIDEO_PROCESSING: bool = False
    FFMPEG_CMD: str = "ffmpeg"
    WHISPER_API_URL: str = ""

    @field_validator("JWT_SECRET_KEY", mode="before")
    @classmethod
    def ensure_secret(cls, value: str | None) -> str:
        if not value or not str(value).strip():
            return secrets.token_urlsafe(48)
        return str(value)

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def storage_root_path(self) -> Path:
        return Path(self.LOCAL_STORAGE_DIR).resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()
