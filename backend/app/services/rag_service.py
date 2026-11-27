import uuid
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.gemini_provider import get_ai_provider
from app.ai.prompts import BASE_SAFETY_PREAMBLE, depth_instruction, format_untrusted_chunks
from app.models.message import Message
from app.models.session import ResearchSession
from app.schemas.search import AskQuestionResponse, CitationExcerpt
from app.services.retrieval_service import retrieve_relevant_chunks


class _RAGStructuredOutput(BaseModel):
    answer: str
    direct_evidence: list[str]
    ai_interpretations: list[str]
    evidence_coverage: str
    insufficient_evidence: bool


async def answer_question_with_rag(
    db: Session,
    user_id: uuid.UUID,
    question: str,
    document_ids: list[uuid.UUID],
    session_id: uuid.UUID | None,
    learning_depth: str,
    selected_tool: str,
) -> AskQuestionResponse:
    # Verify session ownership & load recent conversation context
    history_context = ""
    if session_id:
        sess = db.scalar(
            select(ResearchSession).where(
                ResearchSession.id == session_id,
                ResearchSession.user_id == user_id,
            )
        )
        if not sess:
            from fastapi import status
            from app.core.exceptions import KnowflowException

            raise KnowflowException(
                code="SESSION_NOT_FOUND",
                message="Research session not found or access denied.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        recent_msgs = list(
            db.scalars(
                select(Message)
                .where(Message.session_id == sess.id)
                .order_by(Message.created_at.desc())
                .limit(6)
            ).all()
        )
        recent_msgs.reverse()
        if recent_msgs:
            history_context = "\n".join(
                f"{m.role.upper()}: {m.content[:400]}" for m in recent_msgs
            )

    chunks = await retrieve_relevant_chunks(
        db=db,
        user_id=user_id,
        query=question,
        document_ids=document_ids or None,
        limit=8,
    )

    if not chunks:
        return AskQuestionResponse(
            answer=(
                "Insufficient evidence in your uploaded documents to answer this question. "
                "Upload and process relevant documents first, or broaden your document filter."
            ),
            direct_evidence=[],
            ai_interpretations=[],
            sources=[],
            evidence_coverage="0 matching source excerpts found in your processed documents.",
            insufficient_evidence=True,
            session_id=session_id,
        )

    sources_block = format_untrusted_chunks(chunks)
    prompt = (
        f"User Question: {question}\n"
        f"Selected Processing Tool: {selected_tool}\n"
        f"{depth_instruction(learning_depth)}\n\n"
        + (f"Recent Conversation Context:\n{history_context}\n\n" if history_context else "")
        + f"Retrieved Source Excerpts:\n{sources_block}"
    )

    provider = get_ai_provider()
    structured, _usage = await provider.generate_structured_output(
        prompt=prompt,
        schema=_RAGStructuredOutput,
        system_instruction=BASE_SAFETY_PREAMBLE,
    )

    citations = [
        CitationExcerpt(
            document_id=c["document_id"],
            document_name=c["document_name"],
            page_start=c["page_start"],
            page_end=c["page_end"],
            excerpt=c["chunk_text"][:320] + ("..." if len(c["chunk_text"]) > 320 else ""),
            similarity=c["similarity"],
        )
        for c in chunks[:5]
    ]

    if session_id:
        db.add(
            Message(
                session_id=session_id,
                role="user",
                content=question,
                selected_tool=selected_tool,
                learning_depth=learning_depth,
                sources_json=[],
            )
        )
        db.add(
            Message(
                session_id=session_id,
                role="assistant",
                content=structured.answer,
                selected_tool=selected_tool,
                learning_depth=learning_depth,
                sources_json=[c.model_dump() for c in citations],
            )
        )
        db.commit()

    return AskQuestionResponse(
        answer=structured.answer,
        direct_evidence=structured.direct_evidence,
        ai_interpretations=structured.ai_interpretations,
        sources=citations,
        evidence_coverage=structured.evidence_coverage,
        insufficient_evidence=structured.insufficient_evidence,
        session_id=session_id,
    )
