"""Modular, optional video/audio transcription pipeline (FFmpeg + Whisper-compatible API)."""

from pathlib import Path
import subprocess
from fastapi import status
import httpx

from app.core.config import get_settings
from app.core.exceptions import KnowflowException


def extract_audio_with_ffmpeg(video_path: Path, output_wav: Path) -> Path:
    settings = get_settings()
    if not settings.ENABLE_VIDEO_PROCESSING:
        raise KnowflowException(
            code="VIDEO_PROCESSING_DISABLED",
            message="Video processing is disabled in server configuration.",
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
        )

    cmd = [
        settings.FFMPEG_CMD,
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(output_wav),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        raise KnowflowException(
            code="VIDEO_EXTRACTION_FAILED",
            message="FFmpeg failed to extract audio from video.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    return output_wav


async def transcribe_audio_whisper(audio_path: Path) -> str:
    settings = get_settings()
    if not settings.WHISPER_API_URL:
        raise KnowflowException(
            code="TRANSCRIPTION_UNAVAILABLE",
            message="Whisper transcription endpoint is not configured.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    async with httpx.AsyncClient(timeout=60.0) as client:
        with audio_path.open("rb") as f:
            resp = await client.post(
                settings.WHISPER_API_URL,
                files={"file": (audio_path.name, f, "audio/wav")},
            )
    if resp.status_code >= 400:
        raise KnowflowException(
            code="TRANSCRIPTION_FAILED",
            message="Speech-to-text provider returned an error.",
            status_code=status.HTTP_502_BAD_GATEWAY,
        )
    return str(resp.json().get("text", "")).strip()
