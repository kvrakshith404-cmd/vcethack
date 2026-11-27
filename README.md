# KNOWFLOW AI — Rapid Knowledge Internalization Platform

> **From Information Overload to Intelligent Understanding.**

KNOWFLOW AI is a full-stack knowledge intelligence and learning platform built to help researchers, students, and engineers transform large, complex document collections into structured understanding, connected concepts, guided learning journeys, and evidence-backed decisions.

---

## Cognitive Workflow

`UPLOAD → EXTRACT → UNDERSTAND → CONNECT → INTERNALIZE → DECIDE`

---

## Operating Modes

1. **Live Backend Mode (Signed In)**: Connects via `src/services/` (`VITE_API_BASE_URL`) to the Python FastAPI + PostgreSQL/`pgvector` + Gemini API backend for real document parsing, vector embeddings, hybrid retrieval, citation-grounded RAG Q&A, Knowledge Graph persistence, server-graded quizzes, and multi-session tracking.
2. **Offline Demo Mode (Signed Out)**: Preserves full interactive workspace exploration with clearly labeled simulated demo outputs persisted in browser `LocalStorage` so reviewers can explore the UI even without a running backend.

---

## Key Capabilities

- **Three-Panel Knowledge Workspace**: Collapsible navigation & session history sidebar, central search & research workspace, and collapsible Intelligence Tools panel across 5 categories.
- **Multimodal Upload & Document Pipeline**: Streaming upload validation (extension, MIME, magic bytes, size checks), `PyMuPDF` PDF page extraction, `python-docx` DOCX extraction, `Pillow` image checks + optional `Tesseract` OCR, overlapping chunking, and `pgvector` embeddings (`768` dims + HNSW index).
- **Adaptive Learning Depth Selector**: Switch between **Beginner**, **Intermediate**, and **Deep** explanations across workspace modes.
- **Structured 6-Tab Research Workspace**:
  - **Overview (RAG Q&A)**: Citation-grounded synthesis separating direct document evidence from AI interpretations.
  - **Smart Topic Skimming**: Multi-stage chunked topic/subtopic extraction with page ranges, priority, and 200 WPM reading-time estimates.
  - **Interactive Knowledge Graph (3D Spatial & 2D SVG)**: Three.js 3D spatial concept map and 2D SVG view backed by Gemini + NetworkX `DiGraph` layout and PostgreSQL persistence.
  - **Learning Journey**: Prerequisite-ordered learning stages from foundations to advanced synthesis with completion tracking.
  - **Research Insights**: Cross-paper comparison, research gap identification, contradiction detection, and evidence quality analysis.
  - **Decision Report**: Problem statement, source-backed evidence vs. AI recommendations, evaluated trade-offs, limitations, confidence, and next steps.
- **Skill Analysis & Internalization**: Topic mastery tracking, knowledge gap detection, server-graded interactive quizzes, and cognitive effort self-assessment.
- **Authentication & Security**: Argon2 password hashing, in-memory short-lived JWT access tokens, `HttpOnly` rotating refresh cookies with CSRF checks, owner-scoped queries, rate limiting, and prompt-injection isolation (`<untrusted_source_document>`).

---

## Technology Stack

### Frontend (`src/`)
- **HTML5 & Modular CSS3** (`main.css`, `components.css`, `workspace.css`, `responsive.css`)
- **Vanilla JavaScript (ES6+ Modules)** — zero frontend UI frameworks
- **Three.js** (`three`) & **Lucide Icons** (`lucide`)
- **Vite** development server & production bundler

### Backend (`backend/`)
- **Python 3.11+ & FastAPI + Uvicorn + Pydantic v2** (`/api/v1/*`, OpenAPI `/docs`)
- **PostgreSQL + pgvector + SQLAlchemy 2.x + Alembic**
- **Gemini API** (`google-genai`) behind a swappable `AIProvider` abstraction
- **PyMuPDF, python-docx, Pillow, Tesseract OCR (optional), FFmpeg + Whisper (optional), NetworkX**

---

## Project Structure

```text
knowflow-ai/
├── index.html
├── package.json
├── .env.example
├── README.md
├── src/
│   ├── main.js
│   ├── services/              # Backend API clients (in-memory JWT + cookie refresh)
│   │   ├── api.js
│   │   ├── authApi.js
│   │   ├── documentApi.js
│   │   ├── sessionApi.js
│   │   ├── analysisApi.js
│   │   └── learningApi.js
│   ├── components/            # Modular UI panels, workspace tabs, 3D/2D graphs
│   ├── pages/                 # Home, Research, Documents, Saved, Skill, History, Settings
│   ├── styles/                # Modular dark/light & responsive stylesheets
│   ├── data/                  # Demo fixtures for signed-out exploration
│   └── utils/                 # Storage, file helpers, UI helpers
└── backend/
    ├── requirements.txt
    ├── alembic.ini
    ├── Dockerfile
    ├── .env.example
    ├── README.md
    └── app/
        ├── main.py            # FastAPI entrypoint & /health check
        ├── core/              # Settings, exceptions, security, rate limits, dependencies
        ├── database/          # SQLAlchemy session & Alembic migrations
        ├── models/            # ORM models + pgvector embeddings
        ├── schemas/           # Strict Pydantic request/response contracts
        ├── ai/                # Provider abstraction, Gemini integration, prompts, validation
        ├── services/          # Document ingestion, retrieval, RAG, skimming, graph, research, learning, decisions
        ├── api/v1/            # REST endpoints (auth, users, documents, search, sessions, analysis, graph, learning, reports)
        ├── utils/             # Storage abstraction, text chunker, file parsers, optional video/audio
        └── tests/             # API contract & security validation tests
```

---

## Local Setup

### 1. Frontend
```bash
npm install
cp .env.example .env   # Optionally set VITE_API_BASE_URL (defaults to http://localhost:8000/api/v1)
npm run dev            # Starts Vite on http://localhost:3000
```

Build frontend for production:
```bash
npm run build
```

### 2. Backend & Database
See `backend/README.md` for full details:
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Configure DATABASE_URL, JWT_SECRET_KEY, and GEMINI_API_KEY
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

