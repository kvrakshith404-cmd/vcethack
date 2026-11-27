import os
from pathlib import Path
import sys

# Ensure backend root is importable when running pytest from workspace or backend/
BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-for-knowflow-unit-tests-only-12345")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:3000")
