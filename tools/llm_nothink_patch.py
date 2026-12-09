"""Compatibility shim forwarding to `idiolect.llm_patch`."""
from __future__ import annotations

from idiolect.llm_patch import (
    _apply_patch,
    _inject_reasoning_controls,
    apply_patch,
    inject_reasoning_controls,
)

apply_patch()

__all__ = ["_apply_patch", "_inject_reasoning_controls", "apply_patch", "inject_reasoning_controls"]
