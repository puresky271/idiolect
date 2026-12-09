"""Preserve the legacy tone checker names for existing pack consumers."""
from __future__ import annotations

from . import pragmatics


TONE_RULES = {"presence_declaration", "meta_comment", "mind_reading", "aphorism",
              "customer_service", "visual_claim"}


def detect(text: str, char: str = "") -> dict[str, list[str]]:
    """Report pragmatic findings using the original visual_claim rule name."""
    return {("visual_claim" if key == "ungrounded_sensory_claim" else key): evidence
            for key, evidence in pragmatics.detect(text, actor=char).items()}


def tone_rules(text: str) -> list[str]:
    """List legacy rule names matched in the response."""
    return list(detect(text))
