import uuid
from fastapi import APIRouter, BackgroundTasks, Depends, File, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.exceptions import KnowflowException
from app.core.rate_limit import upload_rate_limit
from app.database.connection import get_db
from app.models.document import DocumentPage
from app.models.user import User
from app.schemas.document import (
    DocumentContentResponse,
    DocumentPageResponse,
    DocumentResponse,
    DocumentStatusResponse,
)
from app.services.document_service import (
    delete_owned_document,
    get_document_chunk_count,
    get_owned_document,
    ingest_uploaded_file,
    list_user_documents,
)
from app.utils.storage import get_storage_backend

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(upload_rate_limit)],
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    doc = await ingest_uploaded_file(db, current_user.id, file, background_tasks)
    return DocumentResponse.model_validate(doc)


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentResponse]:
    offset = (page - 1) * page_size
    docs = list_user_documents(db, current_user.id, offset=offset, limit=page_size)
    return [DocumentResponse.model_validate(d) for d in docs]


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    doc = get_owned_document(db, document_id, current_user.id)
    return DocumentResponse.model_validate(doc)


@router.get("/{document_id}/status", response_model=DocumentStatusResponse)
def get_document_status(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentStatusResponse:
    doc = get_owned_document(db, document_id, current_user.id)
    chunk_count = get_document_chunk_count(db, doc.id)
    return DocumentStatusResponse(
        id=doc.id,
        processing_status=doc.processing_status,
        extracted_text_status=doc.extracted_text_status,
        processing_error=doc.processing_error,
        total_pages=doc.total_pages,
        chunk_count=chunk_count,
    )


@router.get("/{document_id}/content", response_model=DocumentContentResponse)
def get_document_content(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentContentResponse:
    doc = get_owned_document(db, document_id, current_user.id)
    pages = list(
        db.scalars(
            select(DocumentPage)
            .where(DocumentPage.document_id == doc.id)
            .order_by(DocumentPage.page_number.asc())
        ).all()
    )
    return DocumentContentResponse(
        id=doc.id,
        original_filename=doc.original_filename,
        processing_status=doc.processing_status,
        total_pages=doc.total_pages,
        pages=[
            DocumentPageResponse(
                page_number=p.page_number,
                extracted_text=p.extracted_text,
                metadata=p.metadata_json,
            )
            for p in pages
        ],
    )


@router.get("/{document_id}/download")
def download_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    doc = get_owned_document(db, document_id, current_user.id)
    storage = get_storage_backend()
    safe_path = storage.resolve_safe_path(doc.storage_path)
    if not safe_path.exists() or not safe_path.is_file():
        raise KnowflowException(
            code="FILE_MISSING",
            message="Stored document file is no longer available.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    safe_download_name = doc.original_filename.replace('"', "").replace("\r", "").replace("\n", "")
    return FileResponse(
        path=str(safe_path),
        filename=safe_download_name,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{safe_download_name}"'},
    )


@router.delete("/{document_id}", status_code=status.HTTP_200_OK)
def delete_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    delete_owned_document(db, document_id, current_user.id)
    return {"success": True, "deleted_id": str(document_id)}
