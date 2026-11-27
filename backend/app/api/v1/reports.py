from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.rate_limit import ai_rate_limit
from app.database.connection import get_db
from app.models.user import User
from app.schemas.analysis import DecisionReportRequest, DecisionReportResponse
from app.services.decision_service import generate_decision_report

router = APIRouter(prefix="/analysis", tags=["Decision Reports"])


@router.post("/decision-report", response_model=DecisionReportResponse, dependencies=[Depends(ai_rate_limit)])
async def create_decision_report(
    payload: DecisionReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DecisionReportResponse:
    return await generate_decision_report(
        db=db,
        user_id=current_user.id,
        document_ids=payload.document_ids,
        decision_question=payload.decision_question,
    )
