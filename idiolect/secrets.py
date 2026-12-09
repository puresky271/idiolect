"""Optional local secret loader for live LLM runs and probes.

Loads unset environment variables from `<root>/.env` and
`<root>/.streamlit/secrets.toml` (top-level keys via stdlib `tomllib`, with a
line-parser fallback for `.env`). Existing process environment variables are
never overwritten.
"""
from __future__ import annotations

import os
import re
import tomllib
from pathlib import Path

from .paths import repo_root

_ENV_LINE = re.compile(r"^\s*(?:export\s+)?([A-Za-z_][\w]*)\s*=\s*[\"\']?([^\"\'#\n]*)")


def _load_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        match = _ENV_LINE.match(line)
        if match:
            val = match.group(2).strip()
            if val:
                values[match.group(1)] = val
    return values


def _load_toml(path: Path) -> dict[str, str]:
    try:
        data = tomllib.loads(path.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError:
        return {}
    return {
        k: str(v).strip()
        for k, v in data.items()
        if isinstance(v, (str, int, float, bool)) and str(v).strip()
    }


def sync_env_from_secrets(root: Path | None = None) -> int:
    """Inject missing env vars from local secret files; return count injected."""
    base = Path(root) if root is not None else repo_root()
    injected = 0
    sources = (
        (base / ".env", _load_dotenv),
        (base / ".streamlit" / "secrets.toml", _load_toml),
    )
    for path, loader in sources:
        if not path.is_file():
            continue
        for key, value in loader(path).items():
            if value and not os.environ.get(key):
                os.environ[key] = value
                injected += 1
    return injected


__all__ = ["sync_env_from_secrets"]
