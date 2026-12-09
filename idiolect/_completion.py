"""Send a non-streaming chat completion through a configured compatible endpoint."""
from __future__ import annotations

import hashlib
import json
import time
from collections.abc import Mapping
from urllib.request import HTTPRedirectHandler, Request, build_opener


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def payload_metadata(payload):
    """Fingerprint the logical JSON request, excluding credentials and transport headers."""
    data = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    return data, {"payload_sha256": hashlib.sha256(data).hexdigest(),
                  "sent_params": {k: v for k, v in payload.items() if k != "messages"}}


def _field(obj, key, default=None):
    return obj.get(key, default) if isinstance(obj, Mapping) else getattr(obj, key, default)


def completion_fields(response, request_id=None):
    """Normalize either a JSON object or an injected compatible client response."""
    choice = _field(response, "choices")[0]
    usage = _field(response, "usage")
    counts = {k: _field(usage, k) for k in ("prompt_tokens", "completion_tokens", "total_tokens", "reasoning_tokens")
              if _field(usage, k) is not None}
    reasoning = _field(_field(usage, "completion_tokens_details"), "reasoning_tokens")
    if reasoning is not None:
        counts["reasoning_tokens"] = reasoning
    return {"text": _field(_field(choice, "message"), "content") or "",
            "finish_reason": _field(choice, "finish_reason"),
            "usage": counts, "response_model": _field(response, "model"), "response_id": _field(response, "id"),
            "request_id": request_id or _field(response, "_request_id") or _field(response, "request_id")}


def complete_detailed(base: str, key: str, **payload) -> dict:
    """Return response and request provenance for one HTTP attempt."""
    started = time.perf_counter()
    data, meta = payload_metadata(payload)
    url = base.rstrip("/") + "/chat/completions"
    if not url.startswith(("https://", "http://")):
        raise ValueError("Expected an HTTP(S) completion endpoint")
    request = Request(url, data=data,
                      headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    with build_opener(_NoRedirect()).open(request, timeout=90) as stream:
        result = completion_fields(json.load(stream), stream.headers.get("x-request-id"))
    return {**meta, **result, "latency_sec": time.perf_counter() - started}


def complete(base: str, key: str, **payload) -> tuple[str, str | None]:
    """Return reply text and finish reason without logging authorization headers."""
    result = complete_detailed(base, key, **payload)
    return result["text"], result["finish_reason"]
