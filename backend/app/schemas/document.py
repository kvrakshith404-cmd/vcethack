from datetime import datetime
from typing import Optional
import uuid
from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    id: uuid.UUID
    original_filename: str
    file_type: str
    file_size: int
    total_pages: Optional[int] = None
    processing_status: str
    processing_error: Optional[str] = None
    extracted_text_status: str
    uploaded_at: datetime
    processed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class DocumentStatusResponse(BaseModel):
    id: uuid.UUID
    processing_status: str
    extracted_text_status: str
    processing_error: Optional[str] = None
    total_pages: Optional[int] = None
    chunk_count: int = 0


class DocumentPageResponse(BaseModel):
    page_number: int
    extracted_text: str
    metadata: dict


class DocumentContentResponse(BaseModel):
    id: uuid.UUID
    original_filename: str
    processing_status: str
    total_pages: Optional[int] = None
    pages: list[DocumentPageResponse]
