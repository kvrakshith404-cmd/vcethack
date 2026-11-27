from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.rate_limit import ai_rate_limit
from app.database.connection import get_db
from app.models.user import User
from app.schemas.analysis import (
    LearningJourneyRequest,
    LearningJourneyResponse,
    ResearchAnalysisRequest,
    ResearchAnalysisResponse,
    TopicSkimmingRequest,
    TopicSkimmingResponse,
)
from app.services.learning_service import generate_learning_journey
from app.services.research_service import (
    analyze_evidence,
    compare_research,
    detect_contradictions,
    find_research_gaps,
)
from app.services.topic_skimming_service import generate_topic_skimming

router = APIRouter(prefix="/analysis", tags=["Knowledge Analysis"])


@router.post("/topic-skimming", response_model=TopicSkimmingResponse, dependencies=[Depends(ai_rate_limit)])
async def topic_skimming(
    payload: TopicSkimmingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TopicSkimmingResponse:
    return await generate_topic_skimming(
        db=db,
        user_id=current_user.id,
        document_ids=payload.document_ids,
        session_id=payload.session_id,
        learning_depth=payload.learning_depth,
    )


@router.post("/learning-journey", response_model=LearningJourneyResponse, dependencies=[Depends(ai_rate_limit)])
async def learning_journey(
    payload: LearningJourneyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LearningJourneyResponse:
    return await generate_learning_journey(
        db=db,
        user_id=current_user.id,
        document_ids=payload.document_ids,
        session_id=payload.session_id,
        learning_depth=payload.learning_depth,
    )


@router.post("/research-comparison", response_model=ResearchAnalysisResponse, dependencies=[Depends(ai_rate_limit)])
async def research_comparison(
    payload: ResearchAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResearchAnalysisResponse:
    return await compare_research(db, current_user.id, payload.document_ids, payload.focus_query)


@router.post("/research-gaps", response_model=ResearchAnalysisResponse, dependencies=[Depends(ai_rate_limit)])
async def research_gaps(
    payload: ResearchAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResearchAnalysisResponse:
    return await find_research_gaps(db, current_user.id, payload.document_ids, payload.focus_query)


@router.post("/contradictions", response_model=ResearchAnalysisResponse, dependencies=[Depends(ai_rate_limit)])
async def contradictions(
    payload: ResearchAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResearchAnalysisResponse:
    return await detect_contradictions(db, current_user.id, payload.document_ids, payload.focus_query)


@router.post("/evidence", response_model=ResearchAnalysisResponse, dependencies=[Depends(ai_rate_limit)])
async def evidence_analysis(
    payload: ResearchAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResearchAnalysisResponse:
    return await analyze_evidence(db, current_user.id, payload.document_ids, payload.focus_query)
