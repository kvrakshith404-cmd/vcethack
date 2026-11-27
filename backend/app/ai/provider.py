from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, AsyncIterator, Optional, Type
from pydantic import BaseModel


@dataclass
class AIUsageMetadata:
    model: str
    prompt_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0


@dataclass
class AITextResult:
    text: str
    usage: AIUsageMetadata


class AIProvider(ABC):
    """Provider-agnostic interface so Gemini or alternative LLMs can be swapped without touching services."""

    @abstractmethod
    async def generate_text(
        self,
        prompt: str,
        *,
        system_instruction: Optional[str] = None,
        thinking_level: Optional[str] = None,
    ) -> AITextResult:
        """Generate plain text completion."""

    @abstractmethod
    async def generate_structured_output(
        self,
        prompt: str,
        schema: Type[BaseModel],
        *,
        system_instruction: Optional[str] = None,
        thinking_level: Optional[str] = None,
    ) -> tuple[BaseModel, AIUsageMetadata]:
        """Generate JSON strictly conforming to a Pydantic schema."""

    @abstractmethod
    async def generate_embeddings(self, texts: list[str]) -> list[list[float]]:
        """Generate fixed-dimension embedding vectors for text chunks or queries."""

    @abstractmethod
    async def generate_streaming_response(
        self,
        prompt: str,
        *,
        system_instruction: Optional[str] = None,
    ) -> AsyncIterator[str]:
        """Stream response text chunks."""
