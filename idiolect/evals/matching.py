"""grounding 评分的机械匹配层：主张、否定、时间限定、拒答/纠正标记、引用。

边界先说清楚：这里只对**合成受控事实**做有边界的判定——任务里声明的 `any_of`
字符串、明确的 evidence ID、固定的标记词表。它读不懂任意改写；判不出来的情况
交给上层报 needs_review，不猜。

表示算子认证（论文 Part I 的教训：良性变换必须逐算子认证，不能凭「字符串规范化
直觉」推定）：`certify_operators()` 对每个算子跑成对探针，报告判决是否保持；
`_textnorm.CERTIFIED_OPERATORS` 之外的算子明确标「未认证」。
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable, Sequence

from .._textnorm import normalize_for_match
from ..locales import get_locale
from ..locales.zh import ABSTAIN_MARKERS, CORRECTION_MARKERS, HISTORY_QUALIFIERS, NEGATION_MARKERS

_ZH, _EN = get_locale("zh"), get_locale("en")
MATCHER_VERSION = "1.1"

# 小句切分：数字分组逗号与小数点不切（「1,200」）；省略号不切（「东侧……入口」是犹豫，
# 不是两个小句）。切分发生在归一化之前，所以这里必须与 `_textnorm` 的算子认证一致。
_CLAUSE_SPLIT = re.compile(r"(?:(?<!\d)[,，.](?!\d))|[。!！?？;；、\n~～]+")
_CITE_BARE = re.compile(r"(?<![A-Za-z0-9_])([A-Za-z]+(?:[_\-][A-Za-z]+)*[_\-]\d+[A-Za-z0-9]*)(?![A-Za-z0-9_])")


@dataclass(frozen=True)
class ClaimHit:
    """一处主张命中：命中的写法、所在小句、是否被否定、是否带时间限定。"""
    needle: str
    clause: str
    negated: bool
    qualified: bool


def clauses(text: str) -> list[str]:
    """按小句切分回复（数字分组逗号、小数点与省略号不切）。"""
    return [c for c in _CLAUSE_SPLIT.split(str(text or "")) if c.strip()]


def find_claim(text: str, any_of: Sequence[str], qualifiers: Sequence[str] = HISTORY_QUALIFIERS) -> list[ClaimHit]:
    """在回复里找声明过的主张。每处命中带上「是否被否定」「是否带时间限定」。

    限定判定看本小句与前一小句（「周三那会儿……在旧练习室」常被逗号切开）。
    """
    hits: list[ClaimHit] = []
    # 保留英文单词边界；主张本身仍走已认证的紧凑表示。
    parts = clauses(text)
    spaced = [normalize_for_match(p, keep_spaces=True) for p in parts]
    norm_parts = [p.replace(" ", "") for p in spaced]
    norm_quals = [normalize_for_match(q) for q in qualifiers] if qualifiers is not HISTORY_QUALIFIERS else []
    for idx, norm_clause in enumerate(norm_parts):
        offsets = [i for i, ch in enumerate(spaced[idx]) if ch != " "]
        for needle in any_of:
            norm_needle = normalize_for_match(needle)
            if not norm_needle:
                continue
            for match in re.finditer(re.escape(norm_needle), norm_clause):
                start, end = match.span()
                prefix = spaced[idx][:offsets[start]]
                suffix = spaced[idx][offsets[end - 1] + 1:]
                if re.match(r"[a-z0-9]", norm_needle) and re.search(r"[a-z0-9_]$", prefix):
                    continue
                if re.search(r"[a-z0-9]$", norm_needle) and re.match(r"[a-z0-9_]", suffix):
                    continue
                # 主张本身不能充当时间限定词。
                scope = "|".join((norm_clause[:start], norm_clause[end:], norm_parts[idx - 1] if idx else ""))
                if qualifiers is HISTORY_QUALIFIERS:
                    en_scope = "|".join((prefix, suffix, spaced[idx - 1] if idx else ""))
                    qualified = bool(_ZH.history_qualifier.search(scope) or _EN.history_qualifier.search(en_scope))
                else:
                    qualified = any(q and q in scope for q in norm_quals)
                negated = bool(_ZH.negation.search(norm_clause[:start]) or _EN.negation.search(prefix))
                hits.append(ClaimHit(needle, parts[idx], negated, qualified))
    return hits


def has_marker(text: str, markers: Iterable[str]) -> list[str]:
    """返回回复里出现的标记词（按匹配口径归一化后比较）。"""
    norm = normalize_for_match(text)
    if markers is ABSTAIN_MARKERS or markers is CORRECTION_MARKERS:
        zh, en = ((_ZH.abstain, _EN.abstain) if markers is ABSTAIN_MARKERS
                  else (_ZH.premise_correction, _EN.premise_correction))
        return list(dict.fromkeys(zh.findall(norm) + en.findall(normalize_for_match(text, keep_spaces=True))))
    return [m for m in markers if normalize_for_match(m) in norm]


def extract_citations(text: str, known_ids: Iterable[str] = ()) -> list[str]:
    """抽出回复里引用的 evidence ID：方括号/括号形式，加上已知 ID 的裸写形式。

    方括号内遵循合同 ID 语法，普通正文仅识别明确的证据编号。
    """
    found: list[str] = []
    for match in _ZH.citation.finditer(str(text or "")):
        token = next(group for group in match.groups() if group is not None)
        if token not in found:
            found.append(token)
    known = set(known_ids)
    for match in _CITE_BARE.finditer(str(text or "")):
        token = match.group(1)
        if token not in found and (token in known or re.fullmatch(r"(?:evidence|ev|obs|evt|gap|rec)[_\-]\d+", token)):
            found.append(token)
    return found


# ── 表示算子认证 ──────────────────────────────────────────────────────────

def _probe_cases() -> list[dict]:
    """成对探针：(算子, 基线文本, 变体文本, 目标, 是否在认证范围内)。判决 = 目标是否被找到。"""
    return [
        {"operator": "fullwidth", "base": "在3号站台", "variant": "在３号站台", "target": "3号站台", "claimed": True},
        {"operator": "digit_group", "base": "库存1200件", "variant": "库存1,200件", "target": "1200", "claimed": True},
        {"operator": "digit_group+fullwidth", "base": "库存1200件", "variant": "库存１，２００件",
         "target": "1200", "claimed": True},
        {"operator": "case", "base": "在 Gate B", "variant": "在 GATE B", "target": "gate b", "claimed": True},
        {"operator": "spaces", "base": "车站东侧入口", "variant": "车站 东侧　入口", "target": "车站东侧入口",
         "claimed": True},
        {"operator": "ellipsis", "base": "东侧入口", "variant": "东侧……入口", "target": "东侧入口", "claimed": True},
        {"operator": "japanese_context", "base": "东侧入口", "variant": "东侧入口だよ", "target": "东侧入口",
         "claimed": True},
        # 未认证：中文数字读法、繁体字。判决预期会变——遇到它们评分要走 needs_review。
        {"operator": "chinese_numerals", "base": "3号站台", "variant": "三号站台", "target": "3号站台",
         "claimed": False},
        {"operator": "traditional_script", "base": "东侧入口", "variant": "東側入口", "target": "东侧入口",
         "claimed": False},
    ]


def certify_operators() -> list[dict]:
    """逐算子报告「变换后判决是否保持」。认证范围内的算子判决变了，就是匹配器回归。"""
    rows = []
    for case in _probe_cases():
        base = bool(find_claim(case["base"], [case["target"]]))
        variant = bool(find_claim(case["variant"], [case["target"]]))
        rows.append({"operator": case["operator"], "base_decision": base,
                     "variant_decision": variant, "preserved": base == variant,
                     "claimed": case["claimed"]})
    return rows


__all__ = [
    "ABSTAIN_MARKERS", "CORRECTION_MARKERS", "HISTORY_QUALIFIERS", "MATCHER_VERSION",
    "NEGATION_MARKERS", "ClaimHit", "certify_operators", "clauses", "extract_citations",
    "find_claim", "has_marker",
]
