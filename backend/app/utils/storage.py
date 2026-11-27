from abc import ABC, abstractmethod
from pathlib import Path
import uuid
from fastapi import status

from app.core.config import get_settings
from app.core.exceptions import KnowflowException


class StorageBackend(ABC):
    @abstractmethod
    def save_bytes(self, user_id: uuid.UUID, stored_filename: str, data: bytes) -> str:
        """Persist bytes and return storage path/key."""

    @abstractmethod
    def resolve_safe_path(self, storage_path: str) -> Path:
        """Return safe local filesystem path or raise if invalid."""

    @abstractmethod
    def delete_file(self, storage_path: str) -> None:
        """Delete stored file if it exists."""


class LocalStorageBackend(StorageBackend):
    def __init__(self, base_dir: Path) -> None:
        self.base_dir = base_dir.resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def save_bytes(self, user_id: uuid.UUID, stored_filename: str, data: bytes) -> str:
        safe_name = Path(stored_filename).name
        user_dir = (self.base_dir / str(user_id)).resolve()
        if not user_dir.is_relative_to(self.base_dir):
            raise KnowflowException(
                code="INVALID_STORAGE_PATH",
                message="Storage path escaped base directory.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        user_dir.mkdir(parents=True, exist_ok=True)
        target = (user_dir / safe_name).resolve()
        if not target.is_relative_to(user_dir):
            raise KnowflowException(
                code="INVALID_STORAGE_PATH",
                message="Invalid target file path.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        target.write_bytes(data)
        return str(target.relative_to(self.base_dir))

    def resolve_safe_path(self, storage_path: str) -> Path:
        target = (self.base_dir / storage_path).resolve()
        if not target.is_relative_to(self.base_dir):
            raise KnowflowException(
                code="INVALID_STORAGE_PATH",
                message="Access outside storage directory is forbidden.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        return target

    def delete_file(self, storage_path: str) -> None:
        target = self.resolve_safe_path(storage_path)
        if target.exists() and target.is_file():
            target.unlink()


def get_storage_backend() -> StorageBackend:
    settings = get_settings()
    return LocalStorageBackend(settings.storage_root_path)
