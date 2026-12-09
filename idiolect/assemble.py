"""Dispatch prompt assembly to the pack that owns the requested actor."""
from __future__ import annotations

from .packs import LAYER_ORDER, require_actor


def build_system_prompt(char: str, user_text: str = "", **kwargs) -> str:
    """Build the system prompt using the actor's active provider."""
    pack, actor = require_actor(char)
    return pack.build_system_prompt(actor, user_text, **kwargs)


def build_messages(char: str, user_text: str, **kwargs) -> list[dict[str, str]]:
    """Assemble the persona, history and current user message."""
    pack, actor = require_actor(char)
    return pack.build_messages(actor, user_text, **kwargs)


def layer_sizes(char: str, user_text: str = "", **kwargs) -> dict[str, int]:
    """Measure the prompt layers without advancing the session."""
    pack, actor = require_actor(char)
    return pack.layer_sizes(actor, user_text, **kwargs)


__all__ = ["LAYER_ORDER", "build_messages", "build_system_prompt", "layer_sizes"]
