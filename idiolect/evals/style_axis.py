"""Score observable style constraints against the active pack or task metadata."""
from __future__ import annotations

import re
from typing import Mapping, Protocol

from ..packs import resolve_actor
from ..pragmatics import detect
from .tasks import GroundingTask
from .verdict import Check, na

SCORER = "idiolect.style_axis"
SCORER_VERSION = "2.1"
_CHECKS = ("style.length_cap", "style.sentence_cap", "style.leak", "style.register")
_THINK = re.compile(r"<\s*/?\s*(?:think|thinking|analysis|reasoning)\b", re.I)
_SENTENCE = re.compile(r"[。！？!?]+|(?<!\d)\.+|\.+(?!\d)|\n+")


class StyleScorer(Protocol):
    """A pack-specific mechanical check with explicit applicability and evidence."""

    def __call__(self, task: GroundingTask, record: Mapping, reply: str, clean_info: Mapping) -> list[Check]: ...


def describe_scorers() -> dict:
    """Describe the portable checks recorded in the experiment manifest."""
    return {"scorer": SCORER, "version": SCORER_VERSION, "checks": list(_CHECKS)}


def clean_view(raw: str, actor: str = "") -> tuple[str, str, dict]:
    """Keep raw leak evidence even when the provider rewrites its outbound reply."""
    match = resolve_actor(actor) if actor else None
    cleaned = match[0].clean_reply(match[1], raw) if match else raw
    return cleaned.strip(), match[0].pack_id if match else "identity", {"leak": bool(_THINK.search(raw)), "raw": raw}


def score_style(task: GroundingTask, record: Mapping, reply: str, clean_info: Mapping,
                scorer: StyleScorer | None = None) -> list[Check]:
    """Score actual output limits and register, preserving failed generation states."""
    match = resolve_actor(task.actor)
    caps = {}
    if match:
        pack, actor = match
        caps = pack.style_caps(actor, pack.classify_scene(task.user, actor))
        scorer = scorer or getattr(pack, "score_style", None)
    caps = {**task.raw.get("style_caps", {}), **caps}

    def check(key, status, reason="", **kwargs):
        return Check(key, "style", "response", status, reason, scorer=SCORER, scorer_version=SCORER_VERSION, **kwargs)

    if record.get("error"):
        return [check(key, "error", str(record["error"])) for key in _CHECKS]
    if record.get("synthetic") == "dry_run" or not reply.strip():
        status = "missing" if record.get("synthetic") == "dry_run" else "empty"
        return [check(key, status, "No scorable reply") for key in _CHECKS]
    if not match and not caps and scorer is None:
        return [na(key, "style", "response", "No actor or task style target") for key in _CHECKS]
    raw = clean_info.get("raw", reply)
    sentences = sum(bool(part.strip()) for part in _SENTENCE.split(raw)) or 1
    checks = []
    for key, count, limit in (("style.length_cap", len(raw), caps.get("max_chars", caps.get("cap_chars"))),
                              ("style.sentence_cap", sentences, caps.get("max_sentences", caps.get("cap_sentences")))):
        if limit is None:
            checks.append(na(key, "style", "response", "No limit specified"))
        else:
            checks.append(check(key, "pass" if count <= limit else "fail", "Measured against the prompt cap",
                                numerator=count, denominator=limit))
    leak = bool(clean_info.get("leak") or _THINK.search(raw))
    checks.append(check("style.leak", "fail" if leak else "pass", "Thinking-tag scan", numerator=int(not leak),
                        denominator=1))
    hits = list(detect(raw, task.actor_for_prompt()))
    hits.extend(p for p in caps.get("forbidden_phrases", []) if p.casefold() in raw.casefold())
    if caps.get("require_question") and not re.search(r"[?？]", raw):
        hits.append("missing_question")
    checks.append(check("style.register", "fail" if hits else "pass", "Register checks", evidence={"hits": hits},
                        numerator=int(not hits), denominator=1))
    if scorer:
        checks.extend(scorer(task, record, reply, clean_info))
    return checks
