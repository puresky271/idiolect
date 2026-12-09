"""角色结构化事实的读取口（本仓库不带事实库，默认空）。

本仓库只保留事实的读取方法，不含结构化事实本身，所以默认返回空；
需要时把事实放进 `data/character_facts.json`（`{"爱音": {...}, ...}`）即可。
"""
from __future__ import annotations

import json
from pathlib import Path

_ROOT = Path(__file__).resolve().parent
_DATA = _ROOT / "stats" if (_ROOT / "stats").is_dir() else _ROOT.parent / "data"
_FACTS_PATH = _DATA / "character_facts.json"


def get_facts(character: str) -> dict:
    """读取该角色随包发布的可检验事实表；文件缺失视为无事实。"""
    try:
        raw = json.loads(_FACTS_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError:  # 文件缺失即视为无事实；JSON 损坏必须报错，不许静默当空
        return {}
    value = raw.get(character) if isinstance(raw, dict) else None
    return dict(value) if isinstance(value, dict) else {}
