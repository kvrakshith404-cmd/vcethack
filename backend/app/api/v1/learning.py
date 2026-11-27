import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.rate_limit import ai_rate_limit
from app.database.connection import get_db
from app.models.user import User
from app.schemas.learning import (
    EffortFeedbackRequest,
    EffortFeedbackResponse,
    QuizGenerateRequest,
    QuizPublicResponse,
    QuizSubmitRequest,
    QuizSubmitResponse,
    SaveKnowledgeRequest,
    SavedKnowledgeResponse,
)
from app.services.learning_service import (
    delete_saved_knowledge,
    generate_quiz,
    get_learning_progress,
    list_saved_knowledge,
    save_knowledge_item,
    submit_effort_feedback,
    submit_quiz,
)

router = APIRouter(prefix="/learning", tags=["Learning & Knowledge Vault"])


@router.post("/generate-quiz", response_model=QuizPublicResponse, dependencies=[Depends(ai_rate_limit)])
async def create_quiz(
    payload: QuizGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuizPublicResponse:
    return await generate_quiz(
        db=db,
        user_id=current_user.id,
        document_ids=payload.document_ids,
        session_id=payload.session_id,
        difficulty=payload.difficulty,
        num_questions=payload.num_questions,
    )


@router.post("/submit-quiz", response_model=QuizSubmitResponse)
def grade_quiz(
    payload: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuizSubmitResponse:
    return submit_quiz(
        db=db,
        user_id=current_user.id,
        quiz_id=payload.quiz_id,
        answers=payload.answers,
    )


@router.get("/progress")
def read_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return get_learning_progress(db, current_user.id)


@router.post("/save-knowledge", response_model=SavedKnowledgeResponse, status_code=status.HTTP_201_CREATED)
def create_saved_knowledge(
    payload: SaveKnowledgeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedKnowledgeResponse:
    item = save_knowledge_item(
        db=db,
        user_id=current_user.id,
        title=payload.title,
        content=payload.content,
        category=payload.category,
        source_reference=payload.source_reference,
    )
    return SavedKnowledgeResponse.model_validate(item)


@router.get("/saved-knowledge", response_model=list[SavedKnowledgeResponse])
def read_saved_knowledge(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SavedKnowledgeResponse]:
    rows = list_saved_knowledge(db, current_user.id, offset=(page - 1) * page_size, limit=page_size)
    return [SavedKnowledgeResponse.model_validate(item) for item in rows]


@router.delete("/saved-knowledge/{item_id}", status_code=status.HTTP_200_OK)
def remove_saved_knowledge(
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    delete_saved_knowledge(db, current_user.id, item_id)
    return {"success": True, "deleted_id": str(item_id)}


@router.post("/effort-feedback", response_model=EffortFeedbackResponse, status_code=status.HTTP_201_CREATED)
def record_effort_feedback(
    payload: EffortFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EffortFeedbackResponse:
    return submit_effort_feedback(
        db=db,
        user_id=current_user.id,
        session_id=payload.session_id,
        self_reported_effort=payload.self_reported_effort,
        feedback=payload.feedback,
    )
