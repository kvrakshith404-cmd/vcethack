from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.rate_limit import ai_rate_limit
from app.database.connection import get_db
from app.models.user import User
from app.schemas.search import AskQuestionRequest, AskQuestionResponse
from app.services.rag_service import answer_question_with_rag

router = APIRouter(prefix="/search", tags=["Semantic Search & RAG"])


@router.post("/ask", response_model=AskQuestionResponse, dependencies=[Depends(ai_rate_limit)])
async def ask_question(
    payload: AskQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AskQuestionResponse:
    return await answer_question_with_rag(
        db=db,
        user_id=current_user.id,
        question=payload.question,
        document_ids=payload.document_ids,
        session_id=payload.session_id,
        learning_depth=payload.learning_depth,
        selected_tool=payload.selected_tool,
    )
