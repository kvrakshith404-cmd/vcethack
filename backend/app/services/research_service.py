import uuid
from sqlalchemy.orm import Session

from app.ai.gemini_provider import get_ai_provider
from app.ai.prompts import BASE_SAFETY_PREAMBLE, format_untrusted_chunks
from app.schemas.analysis import ResearchAnalysisResponse
from app.services.retrieval_service import load_owned_documents_and_chunks


async def _run_research_mode(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    analysis_type: str,
    task_instruction: str,
    focus_query: str | None,
) -> ResearchAnalysisResponse:
    _docs, chunks = load_owned_documents_and_chunks(db, user_id, document_ids, max_chunks=24)
    focus_line = f"Focus Query: {focus_query}\n" if focus_query else ""
    prompt = (
        f"Analysis Mode: {analysis_type}\n"
        f"{focus_line}"
        f"Task Instructions:\n{task_instruction}\n\n"
        f"Set analysis_type to '{analysis_type}'. Cite exact document names and page numbers in source_citations.\n\n"
        f"Source Excerpts:\n{format_untrusted_chunks(chunks)}"
    )
    provider = get_ai_provider()
    result, _ = await provider.generate_structured_output(
        prompt=prompt,
        schema=ResearchAnalysisResponse,
        system_instruction=BASE_SAFETY_PREAMBLE,
    )
    result.analysis_type = analysis_type
    return result


async def compare_research(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    focus_query: str | None = None,
) -> ResearchAnalysisResponse:
    return await _run_research_mode(
        db=db,
        user_id=user_id,
        document_ids=document_ids,
        analysis_type="research_comparison",
        task_instruction=(
            "Compare methodologies, datasets, assumptions, conclusions, and limitations across the documents. "
            "Highlight both points of agreement and concrete differences, explicitly noting certainty_note where "
            "documents cover different scopes."
        ),
        focus_query=focus_query,
    )


async def find_research_gaps(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    focus_query: str | None = None,
) -> ResearchAnalysisResponse:
    return await _run_research_mode(
        db=db,
        user_id=user_id,
        document_ids=document_ids,
        analysis_type="research_gaps",
        task_instruction=(
            "Identify unanswered questions, unverified assumptions, dataset or evaluation limitations, "
            "and promising follow-up research directions grounded strictly in what the documents lack or state as open."
        ),
        focus_query=focus_query,
    )


async def detect_contradictions(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    focus_query: str | None = None,
) -> ResearchAnalysisResponse:
    return await _run_research_mode(
        db=db,
        user_id=user_id,
        document_ids=document_ids,
        analysis_type="contradictions",
        task_instruction=(
            "Identify conflicting or contradictory claims across the sources. Distinguish true logical/empirical "
            "contradictions from mere differences in scope or experimental conditions, and cite both conflicting sides."
        ),
        focus_query=focus_query,
    )


async def analyze_evidence(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    focus_query: str | None = None,
) -> ResearchAnalysisResponse:
    return await _run_research_mode(
        db=db,
        user_id=user_id,
        document_ids=document_ids,
        analysis_type="evidence_analysis",
        task_instruction=(
            "Evaluate the strength and provenance of evidence supporting key claims. Clearly separate direct empirical "
            "findings in the sources from interpretive claims, and report missing evidence in limitations_and_uncertainty."
        ),
        focus_query=focus_query,
    )
