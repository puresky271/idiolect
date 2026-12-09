"""Compatibility entry point for idiolect.gates.dump."""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from idiolect.gates import dump as _impl

from idiolect.paths import ROOT, load_mygo

load_mygo()


def __getattr__(name):
    return getattr(_impl, name)

REPORT = _impl.REPORT


def write_dump(*args, **kwargs):
    return _impl.write_dump(*args, root=ROOT, output=REPORT, **kwargs)


def main(argv=None):
    return _impl.main(argv, root=ROOT, output=REPORT, actors=_impl.CHARS)


if __name__ == "__main__":
    raise SystemExit(main())
