"""Compatibility accessors for registered actor providers."""
from __future__ import annotations

from .packs import require_actor, resolve_actor


def canonicalize_name(character: str) -> str:
    """Return the canonical actor name or an empty string."""
    match = resolve_actor(character)
    return match[1] if match else ""


def get_role_package(character: str):
    """Return the optional actor-specific API exposed by its provider."""
    match = resolve_actor(character)
    if match and hasattr(match[0], "get_role_package"):
        return match[0].get_role_package(match[1])
    return None


def get_canon_profile(character: str) -> str:
    """Return the actor's canonical profile."""
    pack, actor = require_actor(character)
    return pack.build_system_prompt(actor, "", layers=("canon",))


def get_voice_manifest(character: str) -> str:
    """Return the actor's voice instructions."""
    pack, actor = require_actor(character)
    return pack.build_system_prompt(actor, "", layers=("voice",))


def get_canon_facts(character: str) -> dict:
    """Read structured facts when supplied by the actor API."""
    api = get_role_package(character)
    return api.get_canon_facts() if hasattr(api, "get_canon_facts") else {}


def render_turn_special_block(character: str, user_text: str, **kwargs) -> str:
    """Render the scenario layer using the provider's context conventions."""
    match = resolve_actor(character)
    if not match:
        return ""
    pack, actor = match
    if hasattr(pack, "render_turn_special_block"):
        return pack.render_turn_special_block(actor, user_text, **kwargs)
    return pack.build_system_prompt(actor, user_text, layers=("turn_logic",), **kwargs)


def postprocess_reply(character: str, reply_text: str, history=None) -> dict:
    """Apply optional actor-specific cleanup and preserve diagnostic details."""
    match = resolve_actor(character)
    if match:
        pack, actor = match
        if hasattr(pack, "postprocess_reply"):
            return pack.postprocess_reply(actor, reply_text, history=history)
        reply_text = pack.clean_reply(actor, reply_text)
    return {"text": reply_text, "violations": {}, "ok": True, "skipped": not match}
