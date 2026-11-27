import uuid
from sqlalchemy.orm import Session

from app.ai.gemini_provider import get_ai_provider
from app.ai.prompts import BASE_SAFETY_PREAMBLE, format_untrusted_chunks
from app.schemas.analysis import DecisionReportResponse
from app.services.retrieval_service import load_owned_documents_and_chunks


async def generate_decision_report(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    decision_question: str,
) -> DecisionReportResponse:
    docs, chunks = load_owned_documents_and_chunks(db, user_id, document_ids, max_chunks=24)
    prompt = (
        f"Decision Question: {decision_question}\n"
        f"Documents Covered ({len(docs)}): {', '.join(d.original_filename for d in docs)}\n\n"
        "Generate an evidence-based Decision Report with:\n"
        "- problem_statement\n"
        "- relevant_evidence (cited facts from the sources)\n"
        "- options (2-4 concrete alternatives with advantages, disadvantages, risks, supporting_citations)\n"
        "- limitations (gaps, missing constraints, uncertainty)\n"
        "- evidence_coverage (explicit statement of what the uploaded sources cover and do not cover)\n"
        "- recommended_next_steps\n"
        "Clearly state uncertainty and never claim a guaranteed optimal decision.\n\n"
        f"Source Excerpts:\n{format_untrusted_chunks(chunks)}"
    )
    provider = get_ai_provider()
    report, _ = await provider.generate_structured_output(
        prompt=prompt,
        schema=DecisionReportResponse,
        system_instruction=BASE_SAFETY_PREAMBLE,
    )
    report.disclaimer = (
        "Recommendations are AI-assisted interpretations supported by cited evidence and are not guaranteed correct decisions."
    )
    return report
