"""Compatibility shim forwarding to `idiolect.paths`."""
from __future__ import annotations

from idiolect.paths import (
    CORPUS_DIR,
    DATA,
    REPORT,
    ROOT,
    corpus_dir,
    corpus_file,
    data_dir,
    ensure_dirs,
    fixtures_dir,
    load_mygo,
    repo_root,
    report_dir,
    require_corpus,
)

__all__ = [
    "CORPUS_DIR",
    "DATA",
    "REPORT",
    "ROOT",
    "corpus_dir",
    "corpus_file",
    "data_dir",
    "ensure_dirs",
    "fixtures_dir",
    "load_mygo",
    "repo_root",
    "report_dir",
    "require_corpus",
]
