"""Access the versioned editor schemas shipped with the distribution."""
from __future__ import annotations

import atexit
import json
import re
from contextlib import ExitStack
from functools import cache
from importlib.resources import as_file, files
from pathlib import Path

_resources = ExitStack()
atexit.register(_resources.close)


def list_schemas() -> tuple[str, ...]:
    """从包资源按文件名注册并列出合同，含 voice-baseline/v1。"""
    return tuple(sorted(p.name for p in files(__name__).iterdir() if p.name.endswith(".schema.json")))


@cache
def schema_path(name: str) -> Path:
    """Resolve a filename or contract name such as response-boundary/v1."""
    filename = name.replace("/v", ".v").removesuffix(".schema.json") + ".schema.json"
    if filename not in list_schemas():
        raise ValueError(f"Unknown schema: {name!r}")
    return _resources.enter_context(as_file(files(__name__).joinpath(filename)))


def load_schema(name: str) -> dict:
    """Read a fresh schema object by name."""
    return json.loads(schema_path(name).read_text(encoding="utf-8"))

def validate_document(value, name):
    """只解释仓库随包发布的合同关键字；引用始终在本地包资源中解析。"""
    root = load_schema(name)
    _validate(value, root, root, "$")


def _matches(value, spec, root, path):
    try:
        _validate(value, spec, root, path)
        return True
    except ValueError:
        return False


def _validate(value, spec, root, path):
    if spec is False:
        raise ValueError(f"{path}: 字段不允许")
    if spec is True:
        return
    if "$ref" in spec:
        filename, _, pointer = spec["$ref"].partition("#")
        target_root = load_schema(filename) if filename else root
        target = target_root
        for key in pointer.strip("/").split("/") if pointer else ():
            target = target[key]
        _validate(value, target, target_root, path)
    types = {str: "string", list: "array", dict: "object", bool: "boolean",
             int: "integer", float: "number", type(None): "null"}
    allowed = spec.get("type", [])
    if isinstance(allowed, str):
        allowed = [allowed]
    if allowed and types.get(type(value)) not in allowed and not (type(value) is int and "number" in allowed):
        raise ValueError(f"{path}: 需要 {allowed}")
    if "const" in spec and (type(value) is not type(spec["const"]) or value != spec["const"]):
        raise ValueError(f"{path}: 常量不匹配")
    if "enum" in spec and value not in spec["enum"]:
        raise ValueError(f"{path}: 枚举值无效")
    for rule in spec.get("allOf", []):
        _validate(value, rule, root, path)
    if "anyOf" in spec and not any(_matches(value, rule, root, path) for rule in spec["anyOf"]):
        raise ValueError(f"{path}: 缺少必需的字段组合")
    if "not" in spec and _matches(value, spec["not"], root, path):
        raise ValueError(f"{path}: 字段组合不允许")
    if "if" in spec and _matches(value, spec["if"], root, path):
        _validate(value, spec.get("then", True), root, path)
    if isinstance(value, dict):
        missing = set(spec.get("required", [])) - value.keys()
        if missing or len(value) < spec.get("minProperties", 0):
            raise ValueError(f"{path}: 缺少字段 {sorted(missing)}")
        for k, v in value.items():
            child = spec.get("properties", {}).get(k, spec.get("additionalProperties", True))
            _validate(v, child, root, f"{path}.{k}")
    elif isinstance(value, list):
        if not spec.get("minItems", 0) <= len(value) <= spec.get("maxItems", len(value)):
            raise ValueError(f"{path}: 数组长度超出范围")
        if spec.get("uniqueItems") and len({json.dumps(v, sort_keys=True) for v in value}) != len(value):
            raise ValueError(f"{path}: 数组包含重复项")
        if "contains" in spec and not any(_matches(v, spec["contains"], root, path) for v in value):
            raise ValueError(f"{path}: 缺少必需的数组元素")
        for i, v in enumerate(value):
            _validate(v, spec.get("items", True), root, f"{path}[{i}]")
    elif isinstance(value, str):
        if len(value) < spec.get("minLength", 0) or ("pattern" in spec and not re.search(spec["pattern"], value)):
            raise ValueError(f"{path}: 字符串格式无效")
    elif type(value) in (int, float):
        if not spec.get("minimum", value) <= value <= spec.get("maximum", value):
            raise ValueError(f"{path}: 数值超出范围")
        if "exclusiveMinimum" in spec and value <= spec["exclusiveMinimum"]:
            raise ValueError(f"{path}: 数值低于下限")
