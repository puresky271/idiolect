"""兼容旧入口，转发到 idiolect.distill.analyze_corpus。"""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from functools import partial

from idiolect.distill import analyze_corpus as _impl

_raw = Path(__file__).with_name("raw")
load = partial(_impl.load, source_dir=_raw)
main = partial(_impl.main, source_dir=_raw)


def __getattr__(name):
    return getattr(_impl, name)


if __name__ == "__main__":
    raise SystemExit(main())
