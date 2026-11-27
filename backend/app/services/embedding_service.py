from app.ai.gemini_provider import get_ai_provider


async def embed_texts(texts: list[str]) -> list[list[float]]:
    provider = get_ai_provider()
    return await provider.generate_embeddings(texts)


async def embed_query(query: str) -> list[float]:
    vectors = await embed_texts([query])
    return vectors[0]
