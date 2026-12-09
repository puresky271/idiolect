"""Package experiment files reproducibly and verify their SHA-256 inventory."""
from __future__ import annotations

import hashlib
import json
import re
import tempfile
import zipfile
import zlib
from pathlib import Path

_SCHEMA = "idiolect-bundle/v1"
_INDEX = "bundle.manifest.json"
_REQUIRED = {"manifest.json", "results.json"}
_ALLOWED = _REQUIRED | {"inspect.html", "labels.json", "responses.json"}
_CREATED = {"generator": "idiolect", "zip_timestamp": "1980-01-01T00:00:00", "digest": "sha256"}


def _entry(name: str) -> zipfile.ZipInfo:
    entry = zipfile.ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    return entry


def pack_bundle(experiment_dir: Path, out_path: Path) -> dict:
    """Atomically write a reproducible archive and return its embedded manifest."""
    directory, target = Path(experiment_dir), Path(out_path)
    if target.resolve().parent == directory.resolve() and target.name.lower() in _ALLOWED | {_INDEX}:
        raise ValueError("Bundle destination overlaps an experiment file")
    files = {}
    for name in sorted(_ALLOWED):
        path = directory / name
        if path.is_symlink():
            raise ValueError(f"Expected a regular experiment file: {name}")
        if name in _REQUIRED or path.exists():
            files[name] = path.read_bytes()
    manifest = {"schema_version": _SCHEMA, "created": dict(_CREATED),
                "files": {n: hashlib.sha256(data).hexdigest() for n, data in files.items()}}
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as handle:
        temp = Path(handle.name)
    try:
        with zipfile.ZipFile(temp, "w") as archive:
            archive.writestr(_entry(_INDEX), json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
            for name, data in files.items():
                archive.writestr(_entry(name), data)
        temp.replace(target)
    finally:
        temp.unlink(missing_ok=True)
    return manifest


def _unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate manifest key: {key}")
        result[key] = value
    return result


def verify_bundle(bundle_path: Path) -> dict:
    """Check inventory, duplicates, ZIP readability and every payload digest."""
    try:
        with zipfile.ZipFile(bundle_path) as archive:
            names = archive.namelist()
            if len(set(names)) != len(names) or _INDEX not in names:
                raise ValueError("Duplicate ZIP members or missing bundle manifest")
            if set(names) - {_INDEX} - _ALLOWED or not _REQUIRED.issubset(names):
                raise ValueError("Unexpected or missing experiment files")
            if archive.getinfo(_INDEX).file_size > 65536:
                raise ValueError("Oversized bundle manifest")
            manifest = json.loads(archive.read(_INDEX), object_pairs_hook=_unique_keys)
            if not isinstance(manifest, dict) or manifest.get("schema_version") != _SCHEMA:
                raise ValueError("Unknown bundle schema")
            if not isinstance(manifest.get("created"), dict) or manifest["created"].get("digest") != "sha256":
                raise ValueError("Missing SHA-256 creation metadata")
            files = manifest.get("files")
            if not isinstance(files, dict) or set(files) != set(names) - {_INDEX}:
                raise ValueError("Member inventory differs from the manifest")
            for name, digest in files.items():
                if not isinstance(digest, str) or not re.fullmatch("[a-f0-9]{64}", digest):
                    raise ValueError(f"Malformed digest: {name}")
                with archive.open(name) as stream:
                    if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
                        raise ValueError(f"SHA-256 mismatch: {name}")
    except (OSError, ValueError, RuntimeError, EOFError, zipfile.BadZipFile, zlib.error) as exc:
        return {"ok": False, "issues": [str(exc)]}
    return {"ok": True, "issues": [], "manifest": manifest}
