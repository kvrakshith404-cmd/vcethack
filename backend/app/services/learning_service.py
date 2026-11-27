from datetime import datetime, timezone
import uuid
from fastapi import status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.gemini_provider import get_ai_provider
from app.ai.prompts import BASE_SAFETY_PREAMBLE, depth_instruction, format_untrusted_chunks
from app.core.exceptions import KnowflowException
from app.models.knowledge import KnowledgeTopic, SavedKnowledge
from app.models.learning_progress import CognitiveEffortFeedback, LearningProgress
from app.models.quiz import Quiz, QuizAttempt, QuizQuestion
from app.schemas.analysis import LearningJourneyResponse
from app.schemas.learning import (
    EffortFeedbackResponse,
    QuizPublicResponse,
    QuizQuestionPublic,
    QuizQuestionResult,
    QuizSubmitResponse,
)
from app.services.retrieval_service import load_owned_documents_and_chunks
from app.services.session_service import get_owned_session


class _GeneratedQuizItem(BaseModel):
    topic_name: str
    question_text: str
    options: list[str] = Field(min_length=4, max_length=4)
    correct_answer: int = Field(ge=0, le=3)
    explanation: str


class _GeneratedQuizPayload(BaseModel):
    title: str
    questions: list[_GeneratedQuizItem] = Field(min_length=2)


async def generate_learning_journey(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    session_id: uuid.UUID | None,
    learning_depth: str,
) -> LearningJourneyResponse:
    if session_id:
        get_owned_session(db, session_id, user_id)

    _docs, chunks = load_owned_documents_and_chunks(db, user_id, document_ids, max_chunks=20)
    prompt = (
        f"Design a progressive Learning Journey from Beginner to Intermediate to Advanced based on these documents.\n"
        f"{depth_instruction(learning_depth)}\n"
        "For each stage, specify prerequisite_concepts, whether the dependency order is explicitly stated in the text "
        "('source_supported') or inferred pedagogically ('ai_inferred') in dependency_source, clear learning_objectives, "
        "and a practical suggested_exercise.\n\n"
        f"Source Excerpts:\n{format_untrusted_chunks(chunks)}"
    )
    provider = get_ai_provider()
    journey, _ = await provider.generate_structured_output(
        prompt=prompt,
        schema=LearningJourneyResponse,
        system_instruction=BASE_SAFETY_PREAMBLE,
    )
    return journey


async def generate_quiz(
    db: Session,
    user_id: uuid.UUID,
    document_ids: list[uuid.UUID],
    session_id: uuid.UUID | None,
    difficulty: str,
    num_questions: int,
) -> QuizPublicResponse:
    if session_id:
        get_owned_session(db, session_id, user_id)

    _docs, chunks = load_owned_documents_and_chunks(db, user_id, document_ids, max_chunks=20)
    prompt = (
        f"Create a {num_questions}-question multiple-choice comprehension quiz grounded in the source excerpts.\n"
        f"{depth_instruction(difficulty)}\n"
        "Each question must have exactly 4 distinct options, correct_answer as 0-based index (0..3), a concise "
        "topic_name, and an accurate explanation citing the source evidence.\n\n"
        f"Source Excerpts:\n{format_untrusted_chunks(chunks)}"
    )
    provider = get_ai_provider()
    generated, _ = await provider.generate_structured_output(
        prompt=prompt,
        schema=_GeneratedQuizPayload,
        system_instruction=BASE_SAFETY_PREAMBLE,
    )

    quiz = Quiz(
        user_id=user_id,
        session_id=session_id,
        title=generated.title.strip()[:255] or "Knowledge Check Quiz",
        difficulty=difficulty,
    )
    db.add(quiz)
    db.flush()

    created_questions: list[QuizQuestion] = []
    for item in generated.questions[:num_questions]:
        opts = [o.strip() for o in item.options[:4]]
        while len(opts) < 4:
            opts.append("None of the above")
        q = QuizQuestion(
            quiz_id=quiz.id,
            topic_name=item.topic_name.strip()[:200] or "General",
            question_text=item.question_text.strip(),
            options=opts,
            correct_answer=max(0, min(3, item.correct_answer)),
            explanation=item.explanation.strip(),
        )
        db.add(q)
        created_questions.append(q)

    db.commit()

    # Never return correct_answer or explanation in generation response
    return QuizPublicResponse(
        id=quiz.id,
        title=quiz.title,
        difficulty=quiz.difficulty,
        questions=[
            QuizQuestionPublic(
                id=q.id,
                topic_name=q.topic_name,
                question_text=q.question_text,
                options=q.options,
            )
            for q in created_questions
        ],
    )


def submit_quiz(
    db: Session,
    user_id: uuid.UUID,
    quiz_id: uuid.UUID,
    answers: dict[str, int],
) -> QuizSubmitResponse:
    quiz = db.scalar(select(Quiz).where(Quiz.id == quiz_id, Quiz.user_id == user_id))
    if not quiz:
        raise KnowflowException(
            code="QUIZ_NOT_FOUND",
            message="Quiz not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    questions = list(
        db.scalars(select(QuizQuestion).where(QuizQuestion.quiz_id == quiz.id)).all()
    )
    if not questions:
        raise KnowflowException(
            code="QUIZ_EMPTY",
            message="Quiz contains no questions.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    score = 0
    results: list[QuizQuestionResult] = []
    missed_topics: list[str] = []
    topic_scores: dict[str, list[int]] = {}

    for q in questions:
        selected = answers.get(str(q.id))
        is_correct = selected is not None and int(selected) == int(q.correct_answer)
        if is_correct:
            score += 1
        elif q.topic_name not in missed_topics:
            missed_topics.append(q.topic_name)

        topic_scores.setdefault(q.topic_name, []).append(1 if is_correct else 0)
        results.append(
            QuizQuestionResult(
                question_id=q.id,
                selected_option=selected,
                correct_answer=q.correct_answer,
                is_correct=is_correct,
                explanation=q.explanation,
            )
        )

    attempt = QuizAttempt(
        quiz_id=quiz.id,
        user_id=user_id,
        score=score,
        total_questions=len(questions),
        answers_json=answers,
    )
    db.add(attempt)

    # Update estimated mastery scores for matching owned KnowledgeTopic records
    owned_topics = list(
        db.scalars(select(KnowledgeTopic).where(KnowledgeTopic.user_id == user_id)).all()
    )
    now = datetime.now(timezone.utc)
    for t_name, outcomes in topic_scores.items():
        pct = (sum(outcomes) / len(outcomes)) * 100.0
        matching = next(
            (kt for kt in owned_topics if kt.topic_name.lower() == t_name.lower()),
            None,
        )
        if matching:
            progress = db.scalar(
                select(LearningProgress).where(
                    LearningProgress.user_id == user_id,
                    LearningProgress.topic_id == matching.id,
                )
            )
            if progress:
                new_attempts = progress.attempts + 1
                progress.mastery_score = round(
                    ((progress.mastery_score * progress.attempts) + pct) / new_attempts, 1
                )
                progress.attempts = new_attempts
                progress.last_reviewed_at = now
                db.add(progress)
            else:
                db.add(
                    LearningProgress(
                        user_id=user_id,
                        topic_id=matching.id,
                        mastery_score=round(pct, 1),
                        attempts=1,
                        last_reviewed_at=now,
                    )
                )

    db.commit()

    percentage = round((score / len(questions)) * 100.0, 1)
    return QuizSubmitResponse(
        quiz_id=quiz.id,
        score=score,
        total_questions=len(questions),
        percentage=percentage,
        results=results,
        recommended_revision_topics=missed_topics,
    )


def get_learning_progress(db: Session, user_id: uuid.UUID) -> dict:
    attempts = list(
        db.scalars(
            select(QuizAttempt)
            .where(QuizAttempt.user_id == user_id)
            .order_by(QuizAttempt.completed_at.desc())
            .limit(20)
        ).all()
    )
    topic_rows = db.execute(
        select(LearningProgress, KnowledgeTopic.topic_name)
        .join(KnowledgeTopic, KnowledgeTopic.id == LearningProgress.topic_id)
        .where(LearningProgress.user_id == user_id)
    ).all()
    feedback_rows = list(
        db.scalars(
            select(CognitiveEffortFeedback)
            .where(CognitiveEffortFeedback.user_id == user_id)
            .order_by(CognitiveEffortFeedback.submitted_at.desc())
            .limit(10)
        ).all()
    )

    total_quizzes = len(attempts)
    avg_accuracy = (
        round(
            sum((a.score / max(1, a.total_questions)) * 100.0 for a in attempts) / total_quizzes,
            1,
        )
        if total_quizzes
        else 0.0
    )

    return {
        "mastery_note": "Topic mastery scores are estimated from completed quiz attempts, not guaranteed cognitive measurement.",
        "quizzes_completed": total_quizzes,
        "average_accuracy_pct": avg_accuracy,
        "topics": [
            {
                "topic_id": str(lp.topic_id),
                "topic_name": topic_name,
                "estimated_mastery_score": lp.mastery_score,
                "attempts": lp.attempts,
                "last_reviewed_at": lp.last_reviewed_at.isoformat(),
            }
            for lp, topic_name in topic_rows
        ],
        "recent_attempts": [
            {
                "quiz_id": str(a.quiz_id),
                "score": a.score,
                "total_questions": a.total_questions,
                "percentage": round((a.score / max(1, a.total_questions)) * 100.0, 1),
                "completed_at": a.completed_at.isoformat(),
            }
            for a in attempts
        ],
        "effort_feedback_history": [
            {
                "id": str(f.id),
                "self_reported_effort": f.self_reported_effort,
                "feedback": f.feedback,
                "label": "User-reported cognitive effort",
                "submitted_at": f.submitted_at.isoformat(),
            }
            for f in feedback_rows
        ],
    }


def save_knowledge_item(
    db: Session,
    user_id: uuid.UUID,
    *,
    title: str,
    content: str,
    category: str,
    source_reference: str,
) -> SavedKnowledge:
    item = SavedKnowledge(
        user_id=user_id,
        title=title.strip(),
        content=content.strip(),
        category=category.strip() or "Learning Notes",
        source_reference=source_reference.strip(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def list_saved_knowledge(db: Session, user_id: uuid.UUID, offset: int = 0, limit: int = 100) -> list[SavedKnowledge]:
    return list(
        db.scalars(
            select(SavedKnowledge)
            .where(SavedKnowledge.user_id == user_id)
            .order_by(SavedKnowledge.created_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )


def delete_saved_knowledge(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    item = db.scalar(
        select(SavedKnowledge).where(
            SavedKnowledge.id == item_id,
            SavedKnowledge.user_id == user_id,
        )
    )
    if not item:
        raise KnowflowException(
            code="SAVED_KNOWLEDGE_NOT_FOUND",
            message="Saved knowledge item not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    db.delete(item)
    db.commit()


def submit_effort_feedback(
    db: Session,
    user_id: uuid.UUID,
    *,
    session_id: uuid.UUID | None,
    self_reported_effort: int,
    feedback: str,
) -> EffortFeedbackResponse:
    if session_id:
        get_owned_session(db, session_id, user_id)
    row = CognitiveEffortFeedback(
        user_id=user_id,
        session_id=session_id,
        self_reported_effort=self_reported_effort,
        feedback=feedback.strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return EffortFeedbackResponse(
        id=row.id,
        self_reported_effort=row.self_reported_effort,
        feedback=row.feedback,
        label="User-reported cognitive effort",
        submitted_at=row.submitted_at,
    )
