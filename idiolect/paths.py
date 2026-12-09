"""Centralized path resolution for reports, corpora, fixtures, and pack data.

Environment overrides:
  - IDIOLECT_REPORT_DIR: output directory for reports and experiment artifacts
  - IDIOLECT_CORPUS_DIR: optional external corpus directory (never distributed)
  - IDIOLECT_DATA_DIR:   derived statistics directory (defaults to MyGO pack data if present)
  - IDIOLECT_FIXTURES_DIR: probe fixtures directory
"""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _env_path(name: str, default: Path) -> Path:
    raw = str(os.environ.get(name, "") or "").strip()
    return Path(raw) if raw else default


def repo_root() -> Path:
    """Return the repository or package installation root directory."""
    return ROOT


def report_dir() -> Path:
    """Return the active output directory for reports and experiment bundles."""
    return _env_path("IDIOLECT_REPORT_DIR", ROOT / "report")


def corpus_dir() -> Path:
    """Return the external corpus directory (untracked; never bundled in wheel)."""
    return _env_path("IDIOLECT_CORPUS_DIR", ROOT / "raw" / "gold")


def fixtures_dir() -> Path:
    """Return the probe fixtures directory."""
    return _env_path("IDIOLECT_FIXTURES_DIR", ROOT / "fixtures")


def data_dir(pack_id: str = "mygo") -> Path:
    """Return derived statistics data directory, honoring IDIOLECT_DATA_DIR."""
    override = str(os.environ.get("IDIOLECT_DATA_DIR", "") or "").strip()
    if override:
        return Path(override)
    pack_data = ROOT / "packs" / pack_id / "data"
    return pack_data if pack_data.exists() else ROOT / "data"


CORPUS_DIR = corpus_dir()
REPORT = report_dir()
DATA = data_dir()


def load_mygo():
    """Activate the repository's optional MyGO reference pack when available."""
    from .packs import get_pack, load_pack_dir

    try:
        return get_pack("mygo")
    except KeyError:
        return load_pack_dir(ROOT / "packs" / "mygo")


def corpus_file(lang: str = "cn") -> Path:
    """Return the path to a corpus JSONL file or raise FileNotFoundError."""
    path = corpus_dir() / f"{lang}.jsonl"
    if not path.exists():
        raise FileNotFoundError(
            f"Corpus file not found: {path}. Set IDIOLECT_CORPUS_DIR to a local corpus directory "
            "(source scripts are never distributed with this repository)."
        )
    return path


def require_corpus(lang: str = "cn", *, min_lines: int = 1) -> Path:
    """Fail fast with exit code 1 if the requested corpus file is missing or empty."""
    try:
        path = corpus_file(lang)
    except FileNotFoundError as exc:
        raise SystemExit(f"[stop] {exc}") from None
    count = sum(1 for line in path.read_text(encoding="utf-8").splitlines() if line.strip())
    if count < min_lines:
        raise SystemExit(
            f"[stop] Corpus {path} has {count} non-empty lines (requires >= {min_lines}). "
            "Refusing to overwrite derived statistics with empty data."
        )
    return path


def ensure_dirs() -> None:
    """Ensure the active report directory exists."""
    report_dir().mkdir(parents=True, exist_ok=True)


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
