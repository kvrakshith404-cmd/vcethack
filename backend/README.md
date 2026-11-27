# KNOWFLOW AI — Backend API & Database

FastAPI + PostgreSQL + `pgvector` backend for the **KNOWFLOW AI** Rapid Knowledge Internalization Platform.

## Architecture Overview

- **API Framework**: FastAPI (`app/main.py`) with versioned routers under `/api/v1/*` and interactive OpenAPI docs at `/docs`.
- **Database**: PostgreSQL 16 + `pgvector` (`Vector(768)` embeddings + HNSW cosine index), managed with SQLAlchemy 2.x and Alembic migrations (`app/database/migrations`).
- **Authentication**: Argon2 password hashing, short-lived JWT Bearer access tokens, and `HttpOnly` refresh cookies with rotation & CSRF validation (`X-Requested-With: XMLHttpRequest` + Origin allowlist).
- **Document Processing**: Streaming upload validation (extension, Content-Type, magic bytes, size limit), `PyMuPDF` PDF page extraction, `python-docx` DOCX extraction, `Pillow` image validation with optional `Tesseract` OCR, overlapping text chunking, `pgvector` embedding storage, and optional `FFmpeg` + Whisper video module.
- **Knowledge & AI Intelligence**: Provider-agnostic `AIProvider` (`app/ai/provider.py`) with `GeminiProvider` (`gemini-4-hydrogen` & `gemini-embedding-2` via `google-genai`), prompt-injection isolation (`<untrusted_source_document>`), NetworkX knowledge graphs, multi-stage chunked topic skimming, RAG Q&A, research comparison/gaps/contradictions, decision reports, learning journeys, and server-graded quizzes.

## Local Setup

1. Create and activate a Python 3.11+ virtual environment inside `backend/`:
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   # Set DATABASE_URL, JWT_SECRET_KEY, and GEMINI_API_KEY
   ```
3. Ensure PostgreSQL with `pgvector` is running (or start via Docker), then run migrations:
   ```bash
   alembic upgrade head
   ```
4. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
5. Run backend tests:
   ```bash
   pytest app/tests -v
   ```
