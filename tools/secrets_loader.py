"""Compatibility shim forwarding to `idiolect.secrets`."""
from __future__ import annotations

from idiolect.secrets import sync_env_from_secrets

__all__ = ["sync_env_from_secrets"]
