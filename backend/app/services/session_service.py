import uuid
from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import KnowflowException
from app.models.message import Message
from app.models.session import ResearchSession


def create_session(
    db: Session,
    user_id: uuid.UUID,
    title: str,
    learning_depth: str,
    selected_tool: str,
) -> ResearchSession:
    sess = ResearchSession(
        user_id=user_id,
        title=title.strip(),
        learning_depth=learning_depth,
        selected_tool=selected_tool,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return sess


def list_sessions(
    db: Session,
    user_id: uuid.UUID,
    offset: int = 0,
    limit: int = 50,
) -> list[ResearchSession]:
    return list(
        db.scalars(
            select(ResearchSession)
            .where(ResearchSession.user_id == user_id)
            .order_by(ResearchSession.updated_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )


def get_owned_session(db: Session, session_id: uuid.UUID, user_id: uuid.UUID) -> ResearchSession:
    sess = db.scalar(
        select(ResearchSession).where(
            ResearchSession.id == session_id,
            ResearchSession.user_id == user_id,
        )
    )
    if not sess:
        raise KnowflowException(
            code="SESSION_NOT_FOUND",
            message="Research session not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return sess


def update_owned_session(
    db: Session,
    session_id: uuid.UUID,
    user_id: uuid.UUID,
    *,
    title: str | None = None,
    learning_depth: str | None = None,
    selected_tool: str | None = None,
) -> ResearchSession:
    sess = get_owned_session(db, session_id, user_id)
    if title is not None:
        sess.title = title.strip()
    if learning_depth is not None:
        sess.learning_depth = learning_depth
    if selected_tool is not None:
        sess.selected_tool = selected_tool
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return sess


def delete_owned_session(db: Session, session_id: uuid.UUID, user_id: uuid.UUID) -> None:
    sess = get_owned_session(db, session_id, user_id)
    db.delete(sess)
    db.commit()


def add_session_message(
    db: Session,
    session_id: uuid.UUID,
    user_id: uuid.UUID,
    *,
    role: str,
    content: str,
    selected_tool: str,
    learning_depth: str,
    sources: list[dict],
) -> Message:
    sess = get_owned_session(db, session_id, user_id)
    msg = Message(
        session_id=sess.id,
        role=role,
        content=content,
        selected_tool=selected_tool,
        learning_depth=learning_depth,
        sources_json=sources or [],
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg


def list_session_messages(
    db: Session,
    session_id: uuid.UUID,
    user_id: uuid.UUID,
    offset: int = 0,
    limit: int = 100,
) -> list[Message]:
    sess = get_owned_session(db, session_id, user_id)
    return list(
        db.scalars(
            select(Message)
            .where(Message.session_id == sess.id)
            .order_by(Message.created_at.asc())
            .offset(offset)
            .limit(limit)
        ).all()
    )
