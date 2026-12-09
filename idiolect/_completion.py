"""Send a non-streaming chat completion through a configured compatible endpoint."""
from __future__ import annotations

import json
from urllib.request import HTTPRedirectHandler, Request, build_opener


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def complete(base: str, key: str, **payload) -> tuple[str, str | None]:
    """Return reply text and finish reason without logging authorization headers."""
    url = base.rstrip("/") + "/chat/completions"
    if not url.startswith(("https://", "http://")):
        raise ValueError("Expected an HTTP(S) completion endpoint")
    request = Request(url, data=json.dumps(payload).encode(),
                      headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    with build_opener(_NoRedirect()).open(request, timeout=90) as stream:
        choice = json.load(stream)["choices"][0]
    return choice["message"]["content"] or "", choice.get("finish_reason")
