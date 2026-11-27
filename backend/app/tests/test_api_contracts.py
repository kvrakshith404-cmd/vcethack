import uuid
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.learning import QuizPublicResponse, QuizQuestionPublic


def test_openapi_routes_registered() -> None:
    schema = app.openapi()
    paths = schema.get("paths", {})
    expected_paths = [
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
        "/api/v1/documents/upload",
        "/api/v1/search/ask",
        "/api/v1/sessions",
        "/api/v1/analysis/topic-skimming",
        "/api/v1/analysis/knowledge-graph",
        "/api/v1/analysis/learning-journey",
        "/api/v1/analysis/research-comparison",
        "/api/v1/analysis/research-gaps",
        "/api/v1/analysis/contradictions",
        "/api/v1/analysis/evidence",
        "/api/v1/analysis/decision-report",
        "/api/v1/learning/generate-quiz",
        "/api/v1/learning/submit-quiz",
        "/api/v1/learning/progress",
        "/api/v1/learning/save-knowledge",
        "/api/v1/learning/saved-knowledge",
        "/api/v1/learning/effort-feedback",
    ]
    for path in expected_paths:
        assert path in paths, f"Missing expected endpoint: {path}"


def test_protected_endpoints_require_auth() -> None:
    client = TestClient(app)
    resp = client.get("/api/v1/documents")
    assert resp.status_code == 401
    body = resp.json()
    assert body["success"] is False
    assert body["error"]["code"] == "UNAUTHORIZED"


def test_quiz_public_schema_never_exposes_answers() -> None:
    q = QuizQuestionPublic(
        id=uuid.uuid4(),
        topic_name="Attention",
        question_text="What is scaled dot-product attention?",
        options=["A", "B", "C", "D"],
    )
    resp = QuizPublicResponse(
        id=uuid.uuid4(),
        title="Sample Quiz",
        difficulty="beginner",
        questions=[q],
    )
    dumped = resp.model_dump()
    for question in dumped["questions"]:
        assert "correct_answer" not in question
        assert "explanation" not in question
