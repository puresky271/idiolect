"""Load trusted domain packs and resolve actors within the active registry."""
from __future__ import annotations

import hashlib
import importlib.util
import json
import re
import sys
import tomllib
from collections.abc import Iterable, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from importlib import metadata
from pathlib import Path
from threading import RLock
from typing import Any, Protocol, runtime_checkable

from .paths import file_sha256

LAYER_ORDER = ("canon", "voice", "style_target", "turn_logic")


class PackNotLoadedError(LookupError):
    """An actor has no provider in the active registry."""


@runtime_checkable
class DomainPack(Protocol):
    """Actor assembly, evaluation and provenance supplied by one domain."""

    pack_id: str
    version: str
    description: str
    locale: str

    def actors(self) -> tuple[str, ...]: ...
    def canonicalize_name(self, name: str) -> str: ...
    def has_actor(self, name: str) -> bool: ...
    def build_system_prompt(self, actor: str, user_msg: str, *, session_id: str = "",
                            include_turn_logic: bool = True, layers: tuple[str, ...] | None = None,
                            **kwargs) -> str: ...
    def build_messages(self, actor: str, user_msg: str, *, history=None, session_id: str = "",
                       include_turn_logic: bool = True, **kwargs) -> list[dict[str, str]]: ...
    def layer_sizes(self, actor: str, user_msg: str, **kwargs) -> dict[str, int]: ...
    def style_caps(self, actor: str, scene: str = "") -> dict[str, Any]: ...
    def classify_scene(self, user_msg: str, actor: str = "") -> str: ...
    def clean_reply(self, actor: str, text: str) -> str: ...
    def concrete_lexicon(self, actor: str = "") -> tuple[str, ...]: ...
    def benchmarks(self) -> dict[str, Path]: ...
    def source_digest(self) -> str: ...


def digest_files(root: Path, files: Iterable[Path]) -> str:
    """Hash relative names and file contents independently of traversal order."""
    digest = hashlib.sha256()
    for path in sorted(files, key=lambda p: p.relative_to(root).as_posix()):
        digest.update(path.relative_to(root).as_posix().encode() + b"\0")
        digest.update(bytes.fromhex(file_sha256(path)))
    return digest.hexdigest()


def pack_files(root: Path):
    """Yield distributed sources, excluding interpreter and build artifacts."""
    for p in root.rglob("*"):
        if p.is_file() and not any(part in {"__pycache__", "build", "dist", ".git"}
                                   or part.endswith(".egg-info") for part in p.relative_to(root).parts):
            yield p


def benchmark_paths(files: Iterable[Path]) -> dict[str, Path]:
    """Index suite and replay files by their public CLI names."""
    return {p.stem.replace(".replay.", "."): p for p in sorted(files)}


def validate_style_caps(caps) -> None:
    """Reject malformed style assertions before constructing prompts or scoring."""
    if not isinstance(caps, Mapping):
        raise ValueError("style_caps must be a mapping")
    for key in ("max_chars", "max_sentences", "target_chars", "cap_chars", "cap_sentences"):
        if key in caps and (type(caps[key]) is not int or caps[key] < 1):
            raise ValueError(f"{key} must be a positive integer")
    if "require_question" in caps and type(caps["require_question"]) is not bool:
        raise ValueError("require_question must be a boolean")
    if "notes" in caps and not isinstance(caps["notes"], str):
        raise ValueError("notes must be a string")
    phrases = caps.get("forbidden_phrases", [])
    if not isinstance(phrases, list) or not all(isinstance(p, str) and p.strip() for p in phrases):
        raise ValueError("forbidden_phrases must be a list of nonempty phrases")


class DeclarativePack:
    """Interpret a JSON or TOML specification without executing plugin code."""

    def __init__(self, directory: str | Path):
        root = Path(directory)
        if root.is_dir():
            root = next((root / f for f in ("pack.json", "pack.toml") if (root / f).is_file()), root / "pack.json")
        self.path = root.resolve()
        self.source_path = self.path
        with self.path.open("rb") as stream:
            spec = tomllib.load(stream) if self.path.suffix == ".toml" else json.load(stream)
        self._load_spec(spec)

    @classmethod
    def validate_spec(cls, spec):
        """从内存验证包定义，无需创建文件或注册角色。"""
        pack = cls.__new__(cls)
        pack._load_spec(spec)

    def _load_spec(self, spec):
        if "$schema" in spec and not isinstance(spec["$schema"], str):
            raise ValueError("$schema must be a string")
        self.pack_id = spec["pack_id"]
        self.version = spec["version"]
        self.description = spec.get("description", "")
        self.locale = spec.get("locale", "")
        self._actors = {}
        self._names = {}
        self._scenes = {}
        for actor in spec["actors"]:
            name = actor["canonical_name"]
            if not all(isinstance(actor.get(k), str) and actor[k].strip() for k in
                       ("canonical_name", "canon", "voice")):
                raise ValueError("Each actor needs a nonempty name, canon and voice")
            validate_style_caps(actor.get("style_target", {}))
            for field in ("aliases", "concrete_lexicon", "signature_tics", "self_references"):
                values = actor.get(field, [])
                if not isinstance(values, list) or not all(isinstance(v, str) and v.strip() for v in values):
                    raise ValueError(f"{name}: {field} must contain strings")
            for alias in (name, *actor.get("aliases", [])):
                key = alias.strip().casefold()
                if not key or key in self._names:
                    raise ValueError(f"Empty or duplicate actor alias: {alias!r}")
                self._names[key] = name
            self._actors[name] = actor
            self._scenes[name] = {}
            for rule in actor.get("scenes", []):
                scene = rule["name"]
                if scene in self._scenes[name]:
                    raise ValueError(f"Duplicate scene: {scene}")
                validate_style_caps(rule.get("style_target", {}))
                try:
                    pattern = re.compile(rule["pattern"])
                except re.error as exc:
                    raise ValueError(f"{name}/{scene}: {exc}") from exc
                self._scenes[name][scene] = (pattern, rule)
        if not self._actors:
            raise ValueError("A pack needs at least one actor")

    def actors(self):
        return tuple(self._actors)

    def canonicalize_name(self, name):
        return self._names.get(str(name).strip().casefold(), "")

    def has_actor(self, name):
        return bool(self.canonicalize_name(name))

    def classify_scene(self, user_msg, actor=""):
        rules = self._scenes.get(self.canonicalize_name(actor), {})
        return next((name for name, (pattern, _) in rules.items() if pattern.search(user_msg)), "")

    def style_caps(self, actor, scene=""):
        name = self.canonicalize_name(actor)
        rule = self._scenes[name].get(scene, (None, {}))[1]
        return {**self._actors[name].get("style_target", {}), **rule.get("style_target", {})}

    def _layers(self, actor, user_msg, *, include_turn_logic=True, **kwargs):
        name = self.canonicalize_name(actor)
        spec = self._actors[name]
        scene = self.classify_scene(user_msg, name)
        caps = self.style_caps(name, scene)
        guidelines = []
        for key, label in (("target_chars", "Target characters"), ("max_chars", "Maximum characters"),
                           ("max_sentences", "Maximum sentences")):
            if key in caps:
                guidelines.append(f"{label}: {caps[key]}")
        if caps.get("notes"):
            guidelines.append(caps["notes"])
        if caps.get("require_question"):
            guidelines.append("Ask a question.")
        if caps.get("forbidden_phrases"):
            guidelines.append("Avoid: " + ", ".join(caps["forbidden_phrases"]))
        target = "\n".join(guidelines)
        rule = self._scenes[name].get(scene, (None, {}))[1]
        return {"canon": spec["canon"], "voice": spec["voice"], "style_target": target,
                "turn_logic": rule.get("turn_logic", "") if include_turn_logic else ""}

    def build_system_prompt(self, actor, user_msg, *, layers=None, **kwargs):
        blocks = self._layers(actor, user_msg, **kwargs)
        return "\n\n".join(v for k, v in blocks.items() if v and (layers is None or k in layers))

    def build_messages(self, actor, user_msg, *, history=None, **kwargs):
        return [{"role": "system", "content": self.build_system_prompt(actor, user_msg, **kwargs)},
                *(history or ()), {"role": "user", "content": user_msg}]

    def layer_sizes(self, actor, user_msg, **kwargs):
        return {k: len(v) for k, v in self._layers(actor, user_msg, **kwargs).items()}

    def clean_reply(self, actor, text):
        return text.strip()

    def concrete_lexicon(self, actor=""):
        names = (self.canonicalize_name(actor),) if actor else self.actors()
        return tuple(dict.fromkeys(w for n in names for w in self._actors[n].get("concrete_lexicon", [])))

    def voice_baselines(self):
        """导出声明式角色的评估侧画像与场景参照，不参与提示词装配。"""
        return {name: {"profile": a["voice_baseline"], **{k: a[k] for k in (
            "scene_baselines", "anchor_ref", "concrete_lexicon", "signature_tics", "self_references") if k in a}}
                for name, a in self._actors.items() if "voice_baseline" in a}

    def benchmarks(self):
        if self.path.name.endswith(".pack.json"):
            return benchmark_paths(p for p in self.path.parent.glob(self.pack_id + "*.json") if p != self.path)
        return benchmark_paths((self.path.parent / "benchmarks").glob("*.json"))

    def source_digest(self):
        if self.path.name.endswith(".pack.json"):
            return digest_files(self.path.parent, [self.path, *self.benchmarks().values()])
        return digest_files(self.path.parent, pack_files(self.path.parent))


_registry: dict[str, DomainPack] = {}
_local: ContextVar[dict[str, DomainPack] | None] = ContextVar("active_packs", default=None)
_lock = RLock()
_initialized = False


def _active(*, discover=True):
    global _initialized
    local = _local.get()
    if local is not None:
        return local
    with _lock:
        if not _initialized:
            _initialized = True
            try:
                for path in sorted(Path(__file__).with_name("benchmarks").glob("*.pack.json")):
                    register_pack(DeclarativePack(path))
                if discover:
                    _load_entry_points("idiolect.packs")
            except Exception:
                _registry.clear()
                _initialized = False
                raise
        return _registry


def register_pack(pack: DomainPack) -> DomainPack:
    """Register a pack by ID; reloading the same ID replaces its provider."""
    if not isinstance(pack, DomainPack) or not all(isinstance(value, str) and value.strip()
                                                   for value in (pack.pack_id, pack.version)):
        raise TypeError("Invalid DomainPack interface or identity")
    with _lock:
        active = _active()
        for other in active.values():
            if pack.pack_id == other.pack_id:
                continue
            if any(pack.has_actor(a) for a in other.actors()) or any(other.has_actor(a) for a in pack.actors()):
                raise ValueError(f"Actor conflict between {pack.pack_id} and {other.pack_id}")
        active[pack.pack_id] = pack
    return pack


def unregister_pack(pack_id: str) -> None:
    """Remove one provider from the active registry."""
    with _lock:
        _active().pop(pack_id, None)


def list_packs() -> tuple[DomainPack, ...]:
    """List active providers in stable ID order."""
    with _lock:
        active = _active()
        return tuple(active[k] for k in sorted(active))


def get_pack(pack_id: str) -> DomainPack:
    """Look up an active provider by its ID."""
    return _active()[pack_id]


def clear_packs() -> None:
    """Remove all providers from the current registry."""
    with _lock:
        _active().clear()


@contextmanager
def active_packs_context(packs):
    """Temporarily substitute a registry, restoring it even after an exception."""
    token = _local.set({})
    try:
        for pack in packs.values() if isinstance(packs, Mapping) else packs:
            register_pack(pack)
        yield
    finally:
        _local.reset(token)


def resolve_actor(name: str) -> tuple[DomainPack, str] | None:
    """Return the sole provider and canonical actor name, if available."""
    matches = [(p, p.canonicalize_name(name)) for p in list_packs() if p.has_actor(name)]
    if len(matches) > 1:
        raise ValueError(f"Ambiguous actor alias: {name!r}")
    return next(iter(matches), None)


def require_actor(name: str) -> tuple[DomainPack, str]:
    """Resolve an actor or explain the optional-pack migration."""
    result = resolve_actor(name)
    if result is None:
        raise PackNotLoadedError(f"No loaded pack provides {name!r}. Load its domain pack. "
                                 'For MyGO, pass --pack-dir packs/mygo, call load_pack_dir("packs/mygo"), '
                                 "or install packs/mygo.")
    return result


def load_pack_dir(path: str | Path) -> DomainPack:
    """Load and register a trusted Python factory or a declarative pack."""
    root = Path(path).resolve()
    entry = root / "pack.py"
    if entry.is_file():
        key = "_idiolect_pack_" + hashlib.sha256(str(root).encode()).hexdigest()
        spec = importlib.util.spec_from_file_location(key, entry, submodule_search_locations=[str(root)])
        module = importlib.util.module_from_spec(spec)
        with _lock:
            for directory in root.iterdir():
                if not (directory / "__init__.py").is_file() or directory.name not in sys.modules:
                    continue
                cached = sys.modules[directory.name]
                origin = getattr(cached, "__file__", None)
                if origin is None or Path(origin).resolve().parent != directory.resolve():
                    raise RuntimeError(f"Package origin conflict for {directory.name}: {origin} vs {directory}")
            previous = sys.modules.get(key)
            sys.modules[key] = module
            sys.path.insert(0, str(root))
            try:
                spec.loader.exec_module(module)
                if hasattr(module, "create_pack"):
                    return register_pack(module.create_pack())
            except BaseException:
                if previous is None:
                    sys.modules.pop(key, None)
                else:
                    sys.modules[key] = previous
                raise
            finally:
                sys.path.remove(str(root))
    return register_pack(DeclarativePack(root))


def _load_entry_points(group: str) -> list[DomainPack]:
    points = sorted(metadata.entry_points(group=group), key=lambda ep: ep.name)
    return [register_pack(ep.load()()) for ep in points]


def discover_entry_point_packs(group: str = "idiolect.packs") -> list[DomainPack]:
    """Register factories advertised by installed distributions."""
    with _lock:
        _active(discover=group != "idiolect.packs")
        return _load_entry_points(group)
