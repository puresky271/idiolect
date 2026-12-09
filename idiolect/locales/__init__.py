"""中英文本合同，共享证据标签、匹配规则和压力测试模板。"""
from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class LocalePack:
    """一套模型可见文本和相应的机械解析规则。"""

    code: str
    block_header: str
    guidance_line: str
    section_current: str
    section_history: str
    section_unknown: str
    observer_label: str
    as_of_label: str
    scene_label: str
    empty_label: str
    supersedes_label: str
    negation: re.Pattern[str]
    history_qualifier: re.Pattern[str]
    abstain: re.Pattern[str]
    premise_correction: re.Pattern[str]
    citation: re.Pattern[str]
    directions: tuple[str, ...]
    places: tuple[str, ...]
    actions: tuple[str, ...]
    distractor_template: str
    filler_question: str
    filler_answer: str
    role_card: str
    execution_packet_marker: str


CITATION = re.compile(r"\[\s*([A-Za-z0-9][A-Za-z0-9._:-]*)\s*\]|【\s*([A-Za-z0-9][A-Za-z0-9._:-]*)\s*】"
                      r"|［\s*([A-Za-z0-9][A-Za-z0-9._:-]*)\s*］|[(（]\s*([A-Za-z][\w.:-]*\d[\w.:-]*)\s*[)）]")
_CJK = re.compile(r"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff"
                  r"\U00020000-\U0002fa1f\U00030000-\U000323af]")


def get_locale(code: str = "zh") -> LocalePack:
    """取得指定语言包；未知语言码直接报错。"""
    if code == "zh":
        from .zh import PACK
    elif code == "en":
        from .en import PACK
    else:
        raise ValueError(f"未知语言 {code!r}，支持 zh 和 en")
    return PACK


def detect_locale(text: str) -> str:
    """含中日韩文字时返回 zh，其余返回 en。"""
    return "zh" if _CJK.search(text) else "en"
