"""Compatibility entry point for idiolect.gates.dump_turn_logic_gate."""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from idiolect.gates import dump_turn_logic_gate as _impl

from idiolect.paths import load_mygo

load_mygo()


def __getattr__(name):
    return getattr(_impl, name)


if __name__ == "__main__":
    raise SystemExit(_impl.main())
