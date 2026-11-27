from pathlib import Path
import uuid
from fastapi import UploadFile, status
from PIL import Image
import io

from app.core.config import get_settings
from app.core.exceptions import KnowflowException

ALLOWED_EXTENSIONS = {"pdf", "docx", "txt", "png", "jpg", "jpeg"}

ALLOWED_CONTENT_TYPES = {
    "pdf": {"application/pdf", "application/octet-stream"},
    "docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
        "application/octet-stream",
    },
    "txt": {"text/plain", "text/markdown", "application/octet-stream"},
    "png": {"image/png", "application/octet-stream"},
    "jpg": {"image/jpeg", "image/jpg", "application/octet-stream"},
    "jpeg": {"image/jpeg", "image/jpg", "application/octet-stream"},
}


def validate_file_extension(filename: str) -> str:
    if not filename or "." not in filename:
        raise KnowflowException(
            code="UNSUPPORTED_FORMAT",
            message="File must include a supported extension (PDF, DOCX, TXT, PNG, JPG, JPEG).",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    ext = Path(filename).suffix.lstrip(".").lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise KnowflowException(
            code="UNSUPPORTED_FORMAT",
            message=f"Unsupported file type '.{ext}'. Allowed: PDF, DOCX, TXT, PNG, JPG, JPEG.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    return ext


def validate_magic_bytes(ext: str, content: bytes) -> None:
    if len(content) == 0:
        raise KnowflowException(
            code="INVALID_FILE",
            message="Uploaded file is empty.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    if ext == "pdf":
        if not content.startswith(b"%PDF-"):
            raise KnowflowException(
                code="INVALID_FILE",
                message="File content does not match PDF signature.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
    elif ext == "docx":
        if not content.startswith(b"PK\x03\x04"):
            raise KnowflowException(
                code="INVALID_FILE",
                message="File content does not match DOCX archive signature.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
    elif ext in {"png", "jpg", "jpeg"}:
        try:
            with Image.open(io.BytesIO(content)) as img:
                img.verify()
        except Exception as exc:
            raise KnowflowException(
                code="INVALID_FILE",
                message="Invalid or corrupted image file.",
                status_code=status.HTTP_400_BAD_REQUEST,
            ) from exc
    elif ext == "txt":
        if b"\x00" in content[:4096]:
            raise KnowflowException(
                code="INVALID_FILE",
                message="Binary content is not allowed in TXT files.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )


async def read_and_validate_upload(upload: UploadFile) -> tuple[str, str, bytes]:
    settings = get_settings()
    original_name = Path(upload.filename or "untitled").name
    ext = validate_file_extension(original_name)

    if upload.content_type:
        ct = upload.content_type.split(";")[0].strip().lower()
        if ct not in ALLOWED_CONTENT_TYPES[ext]:
            raise KnowflowException(
                code="UNSUPPORTED_FORMAT",
                message=f"Content-Type '{ct}' does not match .{ext} file.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

    max_bytes = settings.max_upload_bytes
    chunks: list[bytes] = []
    total_size = 0
    chunk_size = 1024 * 1024  # 1 MB stream chunks

    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > max_bytes:
            raise KnowflowException(
                code="FILE_TOO_LARGE",
                message=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            )
        chunks.append(chunk)

    data = b"".join(chunks)
    validate_magic_bytes(ext, data)
    safe_stored_name = f"{uuid.uuid4()}.{ext}"
    return original_name, safe_stored_name, data
