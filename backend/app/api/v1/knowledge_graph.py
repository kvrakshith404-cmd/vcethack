import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.rate_limit import ai_rate_limit
from app.database.connection import get_db
from app.models.user import User
from app.schemas.analysis import KnowledgeGraphRequest, KnowledgeGraphResponse
from app.services.graph_service import build_knowledge_graph, get_graph_node_detail, get_session_graph

router = APIRouter(prefix="/analysis/knowledge-graph", tags=["Knowledge Graph"])


@router.post("", response_model=KnowledgeGraphResponse, dependencies=[Depends(ai_rate_limit)])
async def create_knowledge_graph(
    payload: KnowledgeGraphRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> KnowledgeGraphResponse:
    return await build_knowledge_graph(
        db=db,
        user_id=current_user.id,
        session_id=payload.session_id,
        document_ids=payload.document_ids,
    )


@router.get("/{session_id}", response_model=KnowledgeGraphResponse)
def read_knowledge_graph(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> KnowledgeGraphResponse:
    return get_session_graph(db, current_user.id, session_id)


@router.get("/{session_id}/nodes/{node_id}")
def read_knowledge_graph_node(
    session_id: uuid.UUID,
    node_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return get_graph_node_detail(db, current_user.id, session_id, node_id)
