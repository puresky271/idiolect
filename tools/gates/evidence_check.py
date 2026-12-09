"""Compatibility entry point for idiolect.gates.evidence_check."""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from idiolect.gates import evidence_check as _impl


def __getattr__(name):
    return getattr(_impl, name)


if __name__ == "__main__":
    raise SystemExit(_impl.main())
