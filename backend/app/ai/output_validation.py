import json
from typing import Type, TypeVar
from fastapi import status
from pydantic import BaseModel, ValidationError

from app.core.exceptions import KnowflowException

T = TypeVar("T", bound=BaseModel)


def parse_structured_json(raw_text: str, schema: Type[T]) -> T:
    cleaned = (raw_text or "").strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 2:
            cleaned = "\n".join(lines[1:-1] if lines[-1].strip() == "```" else lines[1:]).strip()

    try:
        data = json.loads(cleaned)
        return schema.model_validate(data)
    except (json.JSONDecodeError, ValidationError) as exc:
        raise KnowflowException(
            code="AI_OUTPUT_INVALID",
            message="The AI model returned an invalid structured response.",
            status_code=status.HTTP_502_BAD_GATEWAY,
        ) from exc
