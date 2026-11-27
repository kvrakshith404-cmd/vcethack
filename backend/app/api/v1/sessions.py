import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.session import (
    MessageCreateRequest,
    MessageResponse,
    SessionCreateRequest,
    SessionResponse,
    SessionUpdateRequest,
)
from app.services.session_service import (
    add_session_message,
    create_session,
    delete_owned_session,
    get_owned_session,
    list_session_messages,
    list_sessions,
    update_owned_session,
)

router = APIRouter(prefix="/sessions", tags=["Research Sessions"])


@router.post("", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def create_research_session(
    payload: SessionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionResponse:
    sess = create_session(
        db=db,
        user_id=current_user.id,
        title=payload.title,
        learning_depth=payload.learning_depth,
        selected_tool=payload.selected_tool,
    )
    return SessionResponse.model_validate(sess)


@router.get("", response_model=list[SessionResponse])
def get_research_sessions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SessionResponse]:
    rows = list_sessions(db, current_user.id, offset=(page - 1) * page_size, limit=page_size)
    return [SessionResponse.model_validate(s) for s in rows]


@router.get("/{session_id}", response_model=SessionResponse)
def get_research_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionResponse:
    sess = get_owned_session(db, session_id, current_user.id)
    return SessionResponse.model_validate(sess)


@router.patch("/{session_id}", response_model=SessionResponse)
def update_research_session(
    session_id: uuid.UUID,
    payload: SessionUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionResponse:
    sess = update_owned_session(
        db=db,
        session_id=session_id,
        user_id=current_user.id,
        title=payload.title,
        learning_depth=payload.learning_depth,
        selected_tool=payload.selected_tool,
    )
    return SessionResponse.model_validate(sess)


@router.delete("/{session_id}", status_code=status.HTTP_200_OK)
def delete_research_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    delete_owned_session(db, session_id, current_user.id)
    return {"success": True, "deleted_id": str(session_id)}


@router.post("/{session_id}/messages", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def post_session_message(
    session_id: uuid.UUID,
    payload: MessageCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    msg = add_session_message(
        db=db,
        session_id=session_id,
        user_id=current_user.id,
        role=payload.role,
        content=payload.content,
        selected_tool=payload.selected_tool,
        learning_depth=payload.learning_depth,
        sources=payload.sources,
    )
    return MessageResponse(
        id=msg.id,
        session_id=msg.session_id,
        role=msg.role,
        content=msg.content,
        selected_tool=msg.selected_tool,
        learning_depth=msg.learning_depth,
        sources=msg.sources_json,
        created_at=msg.created_at,
    )


@router.get("/{session_id}/messages", response_model=list[MessageResponse])
def get_session_messages(
    session_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MessageResponse]:
    rows = list_session_messages(db, session_id, current_user.id, offset=(page - 1) * page_size, limit=page_size)
    return [
        MessageResponse(
            id=m.id,
            session_id=m.session_id,
            role=m.role,
            content=m.content,
            selected_tool=m.selected_tool,
            learning_depth=m.learning_depth,
            sources=m.sources_json,
            created_at=m.created_at,
        )
        for m in rows
    ]
