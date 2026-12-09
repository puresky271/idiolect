"""Compatibility shim forwarding to `idiolect.paths`."""
from __future__ import annotations

from idiolect import paths as _impl
from idiolect.paths import (
    CORPUS_DIR,
    DATA,
    REPORT,
    ROOT,
    corpus_dir,
    data_dir,
    ensure_dirs,
    fixtures_dir,
    load_mygo,
    repo_root,
    report_dir,
)


def corpus_file(lang="cn"):
    """保留旧脚本对模块级语料目录的覆盖。"""
    directory = CORPUS_DIR if CORPUS_DIR != _impl.CORPUS_DIR else None
    return _impl.corpus_file(lang, directory=directory)


def require_corpus(lang="cn", *, min_lines=1):
    """按旧入口选定的目录调用包内语料守卫。"""
    directory = CORPUS_DIR if CORPUS_DIR != _impl.CORPUS_DIR else None
    return _impl.require_corpus(lang, min_lines=min_lines, directory=directory)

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
