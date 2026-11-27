from typing import Literal, Optional
import uuid
from pydantic import BaseModel, Field


class TopicSkimmingRequest(BaseModel):
    document_ids: list[uuid.UUID] = Field(min_length=1)
    session_id: Optional[uuid.UUID] = None
    learning_depth: Literal["beginner", "intermediate", "deep"] = "beginner"


class SkimmedTopicItem(BaseModel):
    topic_name: str
    description: str
    subtopics: list[str]
    page_start: int
    page_end: int
    importance: float = Field(ge=0.0, le=1.0)
    reading_priority: Literal["High", "Medium", "Low"]
    estimated_reading_time_minutes: int
    related_topics: list[str]


class TopicSkimmingResponse(BaseModel):
    topics: list[SkimmedTopicItem]
    recommended_sequence: list[str]
    reading_assumption_wpm: int = 200
    pages_analyzed: int
    total_pages: int
    coverage_note: str


class KnowledgeGraphRequest(BaseModel):
    document_ids: list[uuid.UUID] = Field(min_length=1)
    session_id: uuid.UUID


class GraphNodeOut(BaseModel):
    id: str
    label: str
    description: str
    node_type: str
    source_reference: str
    position: dict


class GraphEdgeOut(BaseModel):
    id: str
    source_node_id: str
    target_node_id: str
    relationship_type: str
    description: str
    confidence: float


class KnowledgeGraphResponse(BaseModel):
    session_id: uuid.UUID
    nodes: list[GraphNodeOut]
    edges: list[GraphEdgeOut]


class LearningJourneyRequest(BaseModel):
    document_ids: list[uuid.UUID] = Field(min_length=1)
    session_id: Optional[uuid.UUID] = None
    learning_depth: Literal["beginner", "intermediate", "deep"] = "beginner"


class LearningJourneyStage(BaseModel):
    stage_title: str
    level: Literal["Beginner", "Intermediate", "Advanced"]
    prerequisite_concepts: list[str]
    dependency_source: Literal["source_supported", "ai_inferred"]
    learning_objectives: list[str]
    suggested_exercise: str


class LearningJourneyResponse(BaseModel):
    recommended_topic_order: list[str]
    stages: list[LearningJourneyStage]


class ResearchAnalysisRequest(BaseModel):
    document_ids: list[uuid.UUID] = Field(min_length=1)
    focus_query: Optional[str] = Field(default=None, max_length=1000)


class ResearchFindingItem(BaseModel):
    title: str
    category: str
    summary: str
    source_citations: list[str]
    certainty_note: str


class ResearchAnalysisResponse(BaseModel):
    analysis_type: str
    summary: str
    items: list[ResearchFindingItem]
    limitations_and_uncertainty: list[str]


class DecisionReportRequest(BaseModel):
    document_ids: list[uuid.UUID] = Field(min_length=1)
    decision_question: str = Field(min_length=4, max_length=2000)


class DecisionOption(BaseModel):
    option_name: str
    advantages: list[str]
    disadvantages: list[str]
    risks: list[str]
    supporting_citations: list[str]


class DecisionReportResponse(BaseModel):
    problem_statement: str
    relevant_evidence: list[str]
    options: list[DecisionOption]
    limitations: list[str]
    evidence_coverage: str
    recommended_next_steps: list[str]
    disclaimer: str = "Recommendations are AI-assisted interpretations supported by cited evidence and are not guaranteed correct decisions."
