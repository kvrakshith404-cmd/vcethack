from dataclasses import dataclass

from app.services.extraction_service import ExtractedPage
from app.utils.text_processing import estimate_tokens


@dataclass
class TextChunk:
    chunk_index: int
    page_start: int
    page_end: int
    chunk_text: str
    token_count: int
    metadata: dict


def build_overlapping_chunks(
    pages: list[ExtractedPage],
    target_words: int = 320,
    overlap_words: int = 60,
) -> list[TextChunk]:
    """Split extracted pages into overlapping chunks while preserving exact page boundaries."""
    chunks: list[TextChunk] = []
    chunk_idx = 0

    word_stream: list[tuple[str, int]] = []
    for page in pages:
        words = page.text.split()
        for w in words:
            word_stream.append((w, page.page_number))

    if not word_stream:
        return []

    step = max(50, target_words - overlap_words)
    pos = 0
    total = len(word_stream)

    while pos < total:
        window = word_stream[pos : pos + target_words]
        text = " ".join(w for w, _ in window)
        page_start = window[0][1]
        page_end = window[-1][1]
        chunks.append(
            TextChunk(
                chunk_index=chunk_idx,
                page_start=page_start,
                page_end=page_end,
                chunk_text=text,
                token_count=estimate_tokens(text),
                metadata={"word_count": len(window)},
            )
        )
        chunk_idx += 1
        if pos + target_words >= total:
            break
        pos += step

    return chunks
