"""Compatibility entry point for packs.mygo.tools.corpus.bd_api."""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from packs.mygo.tools.corpus import bd_api as _impl


def __getattr__(name):
    return getattr(_impl, name)
