import asyncio
import logging
from typing import AsyncIterator, Optional, Type

from fastapi import status
from google import genai
from google.genai import types
from pydantic import BaseModel

from app.ai.output_validation import parse_structured_json
from app.ai.provider import AIProvider, AITextResult, AIUsageMetadata
from app.core.config import get_settings
from app.core.exceptions import KnowflowException
from app.models.document_chunk import EMBEDDING_DIMENSIONS

logger = logging.getLogger("knowflow.ai.gemini")


class GeminiProvider(AIProvider):
    def __init__(self) -> None:
        settings = get_settings()
        self.api_key = settings.GEMINI_API_KEY
        self.text_model = settings.GEMINI_TEXT_MODEL
        self.embedding_model = settings.GEMINI_EMBEDDING_MODEL
        self.timeout_seconds = settings.AI_REQUEST_TIMEOUT_SECONDS
        self.max_retries = settings.AI_MAX_RETRIES
        self._client: Optional[genai.Client] = None

    def _require_client(self) -> genai.Client:
        if not self.api_key or not self.api_key.strip():
            raise KnowflowException(
                code="AI_PROVIDER_UNAVAILABLE",
                message="AI provider is not configured. Set GEMINI_API_KEY on the server.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if self._client is None:
            self._client = genai.Client(
                api_key=self.api_key,
                http_options={"headers": {"User-Agent": "aistudio-build"}},
            )
        return self._client

    async def _run_with_retry(self, fn):
        last_exc: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                return await asyncio.wait_for(asyncio.to_thread(fn), timeout=self.timeout_seconds)
            except asyncio.TimeoutError as exc:
                last_exc = exc
                logger.warning("Gemini request timed out (attempt %d)", attempt + 1)
            except Exception as exc:
                last_exc = exc
                msg = str(exc)
                transient = "429" in msg or "503" in msg or "RESOURCE_EXHAUSTED" in msg or "UNAVAILABLE" in msg
                logger.warning("Gemini request failed (attempt %d): %s", attempt + 1, type(exc).__name__)
                if not transient or attempt >= self.max_retries:
                    break
            await asyncio.sleep(0.8 * (2**attempt))

        raise KnowflowException(
            code="AI_PROVIDER_UNAVAILABLE",
            message="The AI provider could not complete the request. Please try again shortly.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        ) from last_exc

    @staticmethod
    def _extract_usage(response, model_name: str) -> AIUsageMetadata:
        meta = getattr(response, "usage_metadata", None)
        if not meta:
            return AIUsageMetadata(model=model_name)
        return AIUsageMetadata(
            model=model_name,
            prompt_tokens=getattr(meta, "prompt_token_count", 0) or 0,
            output_tokens=getattr(meta, "candidates_token_count", 0) or 0,
            total_tokens=getattr(meta, "total_token_count", 0) or 0,
        )

    async def generate_text(
        self,
        prompt: str,
        *,
        system_instruction: Optional[str] = None,
        thinking_level: Optional[str] = None,
    ) -> AITextResult:
        client = self._require_client()
        config_kwargs: dict = {}
        if system_instruction:
            config_kwargs["system_instruction"] = system_instruction
        if thinking_level:
            config_kwargs["thinking_config"] = types.ThinkingConfig(thinking_level=thinking_level)

        config = types.GenerateContentConfig(**config_kwargs) if config_kwargs else None

        def _call():
            return client.models.generate_content(
                model=self.text_model,
                contents=prompt,
                config=config,
            )

        response = await self._run_with_retry(_call)
        usage = self._extract_usage(response, self.text_model)
        logger.info("Gemini usage model=%s total_tokens=%d", usage.model, usage.total_tokens)
        return AITextResult(text=(response.text or "").strip(), usage=usage)

    async def generate_structured_output(
        self,
        prompt: str,
        schema: Type[BaseModel],
        *,
        system_instruction: Optional[str] = None,
        thinking_level: Optional[str] = None,
    ) -> tuple[BaseModel, AIUsageMetadata]:
        client = self._require_client()
        config_kwargs: dict = {
            "response_mime_type": "application/json",
            "response_schema": schema,
        }
        if system_instruction:
            config_kwargs["system_instruction"] = system_instruction
        if thinking_level:
            config_kwargs["thinking_config"] = types.ThinkingConfig(thinking_level=thinking_level)

        config = types.GenerateContentConfig(**config_kwargs)

        def _call():
            return client.models.generate_content(
                model=self.text_model,
                contents=prompt,
                config=config,
            )

        response = await self._run_with_retry(_call)
        usage = self._extract_usage(response, self.text_model)
        logger.info("Gemini structured usage model=%s total_tokens=%d", usage.model, usage.total_tokens)
        parsed = parse_structured_json(response.text or "", schema)
        return parsed, usage

    async def generate_embeddings(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        client = self._require_client()

        def _call():
            vectors: list[list[float]] = []
            # Batch safely in groups of 32
            for i in range(0, len(texts), 32):
                batch = texts[i : i + 32]
                res = client.models.embed_content(
                    model=self.embedding_model,
                    contents=batch,
                    config=types.EmbedContentConfig(output_dimensionality=EMBEDDING_DIMENSIONS),
                )
                for emb in res.embeddings:
                    vectors.append(list(emb.values))
            return vectors

        try:
            return await self._run_with_retry(_call)
        except KnowflowException:
            raise
        except Exception as exc:
            raise KnowflowException(
                code="EMBEDDING_GENERATION_FAILED",
                message="Failed to generate vector embeddings for document content.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            ) from exc

    async def generate_streaming_response(
        self,
        prompt: str,
        *,
        system_instruction: Optional[str] = None,
    ) -> AsyncIterator[str]:
        client = self._require_client()
        config = (
            types.GenerateContentConfig(system_instruction=system_instruction)
            if system_instruction
            else None
        )
        stream = client.models.generate_content_stream(
            model=self.text_model,
            contents=prompt,
            config=config,
        )
        for chunk in stream:
            if chunk.text:
                yield chunk.text


def get_ai_provider() -> AIProvider:
    return GeminiProvider()
