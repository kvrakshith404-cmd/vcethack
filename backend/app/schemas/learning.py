from datetime import datetime
from typing import Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


class QuizGenerateRequest(BaseModel):
    document_ids: list[uuid.UUID] = Field(min_length=1)
    session_id: Optional[uuid.UUID] = None
    difficulty: Literal["beginner", "intermediate", "deep"] = "beginner"
    num_questions: int = Field(default=5, ge=2, le=12)


class QuizQuestionPublic(BaseModel):
    """Never exposes correct_answer or explanation prior to quiz submission."""

    id: uuid.UUID
    topic_name: str
    question_text: str
    options: list[str]

    model_config = ConfigDict(from_attributes=True)


class QuizPublicResponse(BaseModel):
    id: uuid.UUID
    title: str
    difficulty: str
    questions: list[QuizQuestionPublic]


class QuizSubmitRequest(BaseModel):
    quiz_id: uuid.UUID
    answers: dict[str, int]  # question_id -> selected option index


class QuizQuestionResult(BaseModel):
    question_id: uuid.UUID
    selected_option: Optional[int]
    correct_answer: int
    is_correct: bool
    explanation: str


class QuizSubmitResponse(BaseModel):
    quiz_id: uuid.UUID
    score: int
    total_questions: int
    percentage: float
    results: list[QuizQuestionResult]
    recommended_revision_topics: list[str]


class SaveKnowledgeRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=1, max_length=20000)
    category: str = Field(default="Learning Notes", max_length=64)
    source_reference: str = Field(default="", max_length=255)


class SavedKnowledgeResponse(BaseModel):
    id: uuid.UUID
    title: str
    content: str
    category: str
    source_reference: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EffortFeedbackRequest(BaseModel):
    session_id: Optional[uuid.UUID] = None
    self_reported_effort: int = Field(ge=1, le=5)
    feedback: str = Field(default="", max_length=2000)


class EffortFeedbackResponse(BaseModel):
    id: uuid.UUID
    self_reported_effort: int
    feedback: str
    label: str
    submitted_at: datetime
