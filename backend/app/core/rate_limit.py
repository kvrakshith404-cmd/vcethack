from collections import defaultdict, deque
import threading
import time
from fastapi import Request, status

from app.core.exceptions import KnowflowException


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding window rate limiter (replaceable with Redis in multi-node prod)."""

    def __init__(self, max_requests: int, window_seconds: int, scope: str) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.scope = scope
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def __call__(self, request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        key = f"{self.scope}:{client_ip}"
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            q = self._buckets[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                raise KnowflowException(
                    code="RATE_LIMIT_EXCEEDED",
                    message=f"Too many requests for {self.scope}. Please wait before retrying.",
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            q.append(now)


auth_rate_limit = SlidingWindowRateLimiter(max_requests=20, window_seconds=60, scope="auth")
upload_rate_limit = SlidingWindowRateLimiter(max_requests=15, window_seconds=60, scope="upload")
ai_rate_limit = SlidingWindowRateLimiter(max_requests=30, window_seconds=60, scope="ai_analysis")
