from datetime import datetime
from typing import Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field

LearningDepth = Literal["beginner", "intermediate", "deep"]


class SessionCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    learning_depth: LearningDepth = "beginner"
    selected_tool: str = Field(default="brief-description", max_length=64)


class SessionUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    learning_depth: Optional[LearningDepth] = None
    selected_tool: Optional[str] = Field(default=None, max_length=64)


class SessionResponse(BaseModel):
    id: uuid.UUID
    title: str
    learning_depth: str
    selected_tool: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MessageCreateRequest(BaseModel):
    role: Literal["user", "assistant"] = "user"
    content: str = Field(min_length=1, max_length=20000)
    selected_tool: str = Field(default="brief-description", max_length=64)
    learning_depth: LearningDepth = "beginner"
    sources: list[dict] = Field(default_factory=list)


class MessageResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    role: str
    content: str
    selected_tool: str
    learning_depth: str
    sources: list[dict]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
