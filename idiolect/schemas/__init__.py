"""Access the versioned editor schemas shipped with the distribution."""
from __future__ import annotations

import atexit
import json
from contextlib import ExitStack
from functools import cache
from importlib.resources import as_file, files
from pathlib import Path

_resources = ExitStack()
atexit.register(_resources.close)


def list_schemas() -> tuple[str, ...]:
    """List packaged schema filenames in stable order."""
    return tuple(sorted(p.name for p in files(__name__).iterdir() if p.name.endswith(".schema.json")))


@cache
def schema_path(name: str) -> Path:
    """Resolve a filename or versioned contract name to a process-lifetime path."""
    filename = name.replace("/v", ".v").removesuffix(".schema.json") + ".schema.json"
    if filename not in list_schemas():
        raise ValueError(f"Unknown schema: {name!r}")
    return _resources.enter_context(as_file(files(__name__).joinpath(filename)))


def load_schema(name: str) -> dict:
    """Read a fresh schema object by name."""
    return json.loads(schema_path(name).read_text(encoding="utf-8"))
