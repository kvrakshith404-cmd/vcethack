from datetime import datetime, timezone
import logging
import uuid

from fastapi import BackgroundTasks, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import KnowflowException
from app.database.connection import SessionLocal
from app.models.document import Document, DocumentPage
from app.models.document_chunk import DocumentChunk
from app.services.chunking_service import build_overlapping_chunks
from app.services.embedding_service import embed_texts
from app.services.extraction_service import extract_document_pages
from app.utils.file_validation import read_and_validate_upload
from app.utils.storage import get_storage_backend

logger = logging.getLogger("knowflow.documents")


async def ingest_uploaded_file(
    db: Session,
    user_id: uuid.UUID,
    upload: UploadFile,
    background_tasks: BackgroundTasks,
) -> Document:
    original_name, stored_name, data = await read_and_validate_upload(upload)
    ext = stored_name.rsplit(".", 1)[-1].upper()
    storage = get_storage_backend()
    storage_path = storage.save_bytes(user_id, stored_name, data)

    doc = Document(
        user_id=user_id,
        original_filename=original_name,
        stored_filename=stored_name,
        file_type=ext,
        file_size=len(data),
        storage_path=storage_path,
        processing_status="queued",
        extracted_text_status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    background_tasks.add_task(process_document_background, doc.id)
    return doc


async def process_document_background(document_id: uuid.UUID) -> None:
    """Background ingestion task: extract pages -> clean -> chunk -> embed -> store."""
    db = SessionLocal()
    try:
        doc = db.get(Document, document_id)
        if not doc:
            return

        doc.processing_status = "processing"
        db.add(doc)
        db.commit()

        storage = get_storage_backend()
        safe_path = storage.resolve_safe_path(doc.storage_path)

        extraction = extract_document_pages(safe_path, doc.file_type)
        doc.total_pages = extraction.total_pages
        doc.extracted_text_status = extraction.status_note

        for p in extraction.pages:
            db.add(
                DocumentPage(
                    document_id=doc.id,
                    page_number=p.page_number,
                    extracted_text=p.text,
                    metadata_json=p.metadata,
                )
            )

        chunks = build_overlapping_chunks(extraction.pages)
        if chunks:
            embeddings: list[list[float] | None] = [None] * len(chunks)
            try:
                embeddings = await embed_texts([c.chunk_text for c in chunks])
            except KnowflowException as emb_err:
                logger.warning(
                    "Embedding unavailable for document %s (%s); chunks stored without vectors",
                    doc.id,
                    emb_err.code,
                )
                doc.processing_error = emb_err.message

            for idx, c in enumerate(chunks):
                db.add(
                    DocumentChunk(
                        document_id=doc.id,
                        page_start=c.page_start,
                        page_end=c.page_end,
                        chunk_index=c.chunk_index,
                        chunk_text=c.chunk_text,
                        token_count=c.token_count,
                        embedding=embeddings[idx],
                        metadata_json=c.metadata,
                    )
                )

        doc.processing_status = "completed"
        doc.processed_at = datetime.now(timezone.utc)
        db.add(doc)
        db.commit()
    except Exception as exc:
        logger.exception("Document processing failed for %s", document_id)
        db.rollback()
        doc = db.get(Document, document_id)
        if doc:
            doc.processing_status = "failed"
            doc.processing_error = "Document extraction failed."
            db.add(doc)
            db.commit()
    finally:
        db.close()


def get_owned_document(db: Session, document_id: uuid.UUID, user_id: uuid.UUID) -> Document:
    doc = db.scalar(
        select(Document).where(Document.id == document_id, Document.user_id == user_id)
    )
    if not doc:
        raise KnowflowException(
            code="DOCUMENT_NOT_FOUND",
            message="Document not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return doc


def list_user_documents(db: Session, user_id: uuid.UUID, offset: int = 0, limit: int = 50) -> list[Document]:
    return list(
        db.scalars(
            select(Document)
            .where(Document.user_id == user_id)
            .order_by(Document.uploaded_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )


def get_document_chunk_count(db: Session, document_id: uuid.UUID) -> int:
    return int(
        db.scalar(
            select(func.count(DocumentChunk.id)).where(DocumentChunk.document_id == document_id)
        )
        or 0
    )


def delete_owned_document(db: Session, document_id: uuid.UUID, user_id: uuid.UUID) -> None:
    doc = get_owned_document(db, document_id, user_id)
    storage = get_storage_backend()
    storage.delete_file(doc.storage_path)
    db.delete(doc)
    db.commit()
