"""A circuit breaker shared by every model call (agent, supervisor, rewrite, rerank, judge, embeddings).

Free providers fail in two ways: a daily quota ("per-day" 429), which will not recover until the quota resets at
midnight UTC, and short rate limits or server errors, which recover in seconds. A provider that hit its daily quota
is skipped until the reset; one that rate-limited or errored is skipped for a short cool-down. Skipping is instant, so
a dead provider costs nothing and the next provider in the chain (or the deterministic answer) takes over.
"""
from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

_open_until: dict[str, float] = {}
_reason: dict[str, str] = {}


def key(base_url: str, model: str = "") -> str:
    host = urlparse(base_url).netloc
    return host if "openrouter" in host else f"{host}|{model}"   # OpenRouter's daily quota is per account


def available(base_url: str, model: str = "") -> bool:
    return time.time() >= _open_until.get(key(base_url, model), 0)


def record_failure(base_url: str, model: str, exc: Exception) -> None:
    code = getattr(exc, "status_code", None)
    msg = str(exc).lower()
    k = key(base_url, model)
    if code == 429 and ("per-day" in msg or "per day" in msg or "daily" in msg):
        now = datetime.now(timezone.utc)
        reset = (now + timedelta(days=1)).replace(hour=0, minute=0, second=5, microsecond=0)
        _open_until[k], _reason[k] = reset.timestamp(), "daily quota reached"
    elif code == 429:
        _open_until[k], _reason[k] = time.time() + 20, "rate limited"
    elif code and code >= 500:
        _open_until[k], _reason[k] = time.time() + 15, f"server error {code}"


def status() -> dict:
    now = time.time()
    return {k: {"skipped_for_s": int(v - now), "reason": _reason.get(k)} for k, v in _open_until.items() if v > now}
