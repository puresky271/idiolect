"""Compatibility entry point for idiolect.gates.doctor."""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from idiolect.gates import doctor as _impl

from packs.mygo.tools import doctor_checks

main = _impl.legacy_main


def __getattr__(name):
    if hasattr(_impl, name):
        return getattr(_impl, name)
    return getattr(doctor_checks, name)


if __name__ == "__main__":
    raise SystemExit(main())
