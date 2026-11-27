import re

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_MULTI_SPACE_RE = re.compile(r"[ \t]{2,}")
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")


def clean_extracted_text(text: str) -> str:
    if not text:
        return ""
    cleaned = _CONTROL_CHARS_RE.sub("", text)
    cleaned = cleaned.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = _MULTI_SPACE_RE.sub(" ", cleaned)
    cleaned = _MULTI_NEWLINE_RE.sub("\n\n", cleaned)
    return cleaned.strip()


def estimate_tokens(text: str) -> int:
    if not text:
        return 0
    return max(1, len(text.split()) + len(text) // 16)


def estimate_reading_minutes(word_count: int, wpm: int = 200) -> int:
    """Transparent reading time estimate assuming 200 words per minute for dense technical material."""
    if word_count <= 0:
        return 1
    return max(1, round(word_count / wpm))
