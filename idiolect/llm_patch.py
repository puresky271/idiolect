"""Optional OpenAI client reasoning-mode control patch for live probes.

Injects model-family reasoning defaults (Qwen thinking opt-out, DeepSeek
thinking budget) idempotently when `openai` is installed. No-op when `openai`
is absent so core runtime stays zero-dependency.
"""
from __future__ import annotations

import os
import sys
from typing import Any

_PATCHED = False
_TRUE_VALUES = {"1", "true", "yes", "on", "y", "enabled", "enable"}
_FALSE_VALUES = {"0", "false", "no", "off", "n", "disabled", "disable"}


def _env_flag(name: str, default: bool) -> bool:
    raw = str(os.getenv(name, "") or "").strip().lower()
    if not raw:
        return bool(default)
    if raw in _TRUE_VALUES:
        return True
    if raw in _FALSE_VALUES:
        return False
    return bool(default)


def _env_int(name: str, default: int) -> int:
    try:
        return int(str(os.getenv(name, "") or default).strip())
    except ValueError:
        return int(default)


def _deepseek_reasoning_effort() -> str:
    raw = str(os.getenv("DEEPSEEK_REASONING_EFFORT", "high") or "high").strip().lower()
    return raw if raw in {"high", "max"} else "high"


def inject_reasoning_controls(kwargs: dict[str, Any]) -> dict[str, Any]:
    """Attach model-family reasoning defaults without overriding explicit caller flags."""
    model = str(kwargs.get("model", "") or "").lower()
    eb = dict(kwargs.get("extra_body") or {})
    if "qwen" in model:
        eb.setdefault("enable_thinking", False)
    elif "deepseek" in model:
        explicit_thinking = eb.get("thinking")
        explicitly_disabled = (
            isinstance(explicit_thinking, dict)
            and str(explicit_thinking.get("type", "") or "").strip().lower() == "disabled"
        )
        if _env_flag("DEEPSEEK_THINKING", True) and not explicitly_disabled:
            eb.setdefault("thinking", {"type": "enabled"})
            eb.setdefault("reasoning_effort", _deepseek_reasoning_effort())
            reasoning_budget = _env_int("DEEPSEEK_REASONING_BUDGET", 1500)
            if reasoning_budget > 0 and kwargs.get("max_tokens") is not None:
                try:
                    original = int(kwargs.get("max_tokens") or 0)
                    kwargs["max_tokens"] = max(original + reasoning_budget, 600)
                except (TypeError, ValueError):
                    pass
        else:
            eb.setdefault("thinking", {"type": "disabled"})
    else:
        return kwargs
    kwargs["extra_body"] = eb
    return kwargs


_inject_reasoning_controls = inject_reasoning_controls


def apply_patch() -> bool:
    """Idempotently wrap openai Completions/AsyncCompletions create methods."""
    global _PATCHED
    if _PATCHED:
        return True
    try:
        import openai.resources.chat.completions as _oai_cc

        orig_create = _oai_cc.Completions.create
        orig_acreate = _oai_cc.AsyncCompletions.create

        def _patched(self, **kwargs):
            return orig_create(self, **inject_reasoning_controls(kwargs))

        async def _apatched(self, **kwargs):
            return await orig_acreate(self, **inject_reasoning_controls(kwargs))

        _oai_cc.Completions.create = _patched
        _oai_cc.AsyncCompletions.create = _apatched
        _PATCHED = True
        return True
    except Exception as exc:
        print(f"[llm_patch] skip: {exc}", file=sys.stderr)
        return False


_apply_patch = apply_patch

__all__ = ["apply_patch", "inject_reasoning_controls"]
