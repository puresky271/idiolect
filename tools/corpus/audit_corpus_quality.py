"""Compatibility entry point for packs.mygo.tools.corpus.audit_corpus_quality."""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from packs.mygo.tools.corpus import audit_corpus_quality as _impl


def __getattr__(name):
    return getattr(_impl, name)

def main():
    return _impl.main(source_dir=Path(__file__).resolve().parent)


if __name__ == "__main__":
    raise SystemExit(main())
