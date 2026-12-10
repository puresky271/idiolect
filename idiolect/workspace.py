"""上下文工作区：四层 prompt 在真实聊天系统里的「前后文骨架」。

每一轮要做的事是：把十几路候选材料（状态帧、记忆召回、事实卡、八卦、
认知指令……）全部收集成「工作区」，打分排序、按预算裁剪，再按**固定层序**
装配成 messages。本模块提供这套结构的两块通用骨架：

1. **装配骨架**（`ContextWorkspace` + `assemble`）：12 层固定顺序、空块剔除、
   整体预算尾裁、执行包贴到本轮 user 消息末尾（`build_workspace_messages` 负责贴，
   `assemble` 只贴它已经装配进来的那条 user）。
2. **事实选择器**（`select_facts`）：候选事实 → 词汇重叠 + 新近度 + 渠道/类型
   加权 → 阈值过滤 → 近去重 → 条数与字符双预算。打分公式与权重是
   实测调校值（各常量的出处见下方注释）。

**本模块未收录的部分**（各自依赖更大的系统，见 docs/context-workspace.md）：
语义向量通道（要 bge-m3）、纠偏取代、注入记账、级联折叠、生命周期卡。

与四层的关系：四层回答「这个角色该怎么说话」，工作区回答「这一轮还该让模型
知道什么」。`build_workspace_messages` 把四层放在 persona 位（首层、不可裁剪），
调用方把记忆/日程/世界状态等块挂进其余层位即可。
"""
from __future__ import annotations

import re
import warnings
from dataclasses import dataclass
from typing import Any, Callable, Mapping, Sequence

from .packs import resolve_actor

# 设计理由：稳定前缀在前（缓存命中），动态上下文居中，
# 执行指令不单独成块、而是贴到最后一条 user 之后（离生成端最近，最不容易被稀释）。
LAYER_ORDER = (
    "persona",                 # 人格 prompt（idiolect 四层放这里）
    "historical_recap",        # 历史聊天摘要
    "current_state",           # 角色当前状态帧（位置/日程/天气/心情）
    "interlocutor_state",      # 对话方状态帧
    "proactive_continuity",    # 主动连续性（上次说到哪、待续的话头）
    "fact_workspace",          # 事实工作区（select_facts 的产出写这里）
    "memory_recall",           # 记忆召回
    "cluster_memory",          # 聚类记忆
    "conversation_arc",        # 对话弧线（本场对话的阶段/走向）
    "on_demand_evidence",      # 按需证据（用户问起才查的细节）
    "cognitive",               # 认知指令
    "recent_dialogue_guard",   # 最近对话护栏（防复读/防矛盾）
)


@dataclass(frozen=True)
class ContextBlock:
    """工作区里的一个上下文块：层名、正文、是否 pinned。"""
    key: str
    text: str
    pinned: bool = False       # pinned 的块不参与预算裁剪（persona 默认 pinned）


# 证据合同（EvidenceEnvelope / TemporalEvidenceContext …）独立在 evidence_contract.py：
# workspace 只是它的一个消费者。这里 re-export 旧名字，旧的
# `from idiolect.workspace import EvidenceEnvelope` 写法继续成立。
from .evidence_contract import (  # noqa: E402
    EvidenceEnvelope,
    KnowledgeProjection,
    TemporalEvidenceContext,
    coerce_temporal_evidence_context,
)


class ContextWorkspace:
    """一轮对话的上下文工作区：按固定层序收块，再整体装配成 messages。"""

    def __init__(self) -> None:
        self._blocks: dict[str, ContextBlock] = {}

    def add(self, key: str, text: str, *, pinned: bool = False,
            replace: bool = False) -> "ContextWorkspace":
        """挂入一个上下文块。

        - 空文本直接忽略（层不存在比空层好）。
        - **同一个 key 加第二次默认是追加**（中间空一行），`pinned` 取两者的或。
          十几路候选材料挂进同一层是常态（两路召回都写 `memory_recall`），
          早先的实现在这里静默覆盖，先到的那份直接消失，而且第二次不带 `pinned`
          时还会把 pin 一起弄丢。
        - 想整块换掉就传 `replace=True`，此时 `pinned` 以本次传的为准。
        """
        body = str(text or "").strip()
        if not body:
            return self
        key = str(key)
        old = self._blocks.get(key)
        if old is None or replace:
            self._blocks[key] = ContextBlock(key, body, pinned)
        else:
            self._blocks[key] = ContextBlock(key, f"{old.text}\n\n{body}",
                                             old.pinned or pinned)
        return self

    def texts(self) -> dict[str, str]:
        return {key: block.text for key, block in self._blocks.items()}

    def add_evidence_context(
        self,
        context: TemporalEvidenceContext | Mapping[str, Any],
        *,
        key: str = "on_demand_evidence",
        pinned: bool = False,
        include_provenance: bool = True,
        locale: str = "zh",
    ) -> "ContextWorkspace":
        """把结构化时空证据作为一个普通 workspace 层加入。

        证据层默认不 pinned，允许在总预算不足时整块摘除；调用方若有更严格的
        合同可显式 ``pinned=True``。旧的 ``add`` / ``assemble`` API 不受影响。
        """
        resolved = coerce_temporal_evidence_context(context)
        if resolved is None:
            return self
        return self.add(key, resolved.render(include_provenance=include_provenance, locale=locale), pinned=pinned)

    def _ordered_keys(self) -> list[str]:
        known = [key for key in LAYER_ORDER if key in self._blocks]
        custom = [key for key in self._blocks if key not in LAYER_ORDER]
        return known + custom  # 自定义层排在 12 层之后、对话历史之前

    def assemble(
        self,
        *,
        history: list[dict] | None = None,
        execution_packet: str = "",
        max_chars: int = 0,
        trace: dict | None = None,
    ) -> list[dict]:
        """装配 messages：system 块按层序 → 对话历史 → 执行包贴**已装配的最后一条 user**。

        `max_chars` > 0 时做整体预算裁剪：从层序尾部开始整块摘除未 pinned 的块，
        直到 system 总量达标。不切块内文本——切半块上下文比整块缺失更难排查。
        **pinned 层（persona 通常就在里面）不参与裁剪**：如果它们本身就超预算，
        这里发一条 `RuntimeWarning` 而不是静默超发。

        注意 `execution_packet` 的作用对象：它贴的是**这里已有**的最后一条 user，
        也就是历史里的上一轮。本轮那句话还没进 messages（通常由调用方随后 append），
        所以「把执行包放到离生成端最近的位置」这件事，`build_workspace_messages`
        会自己处理——它在 append 本轮 user 时贴上。这里不传 packet 就对了。

        给了 packet 却没有可贴的 user 时**直接报错**：静默丢弃会让「模型没遵守执行
        指令」变成一个查不出来的现象（这条是踩过的坑）。

        `trace` 传一个空 dict 进来，装配完会写入层序、各层字符数、pinned 与被预算
        摘除的层（长上下文计量与评测要分清「装配丢了证据」和「模型没用证据」）。
        不传时行为与输出和旧版完全一致。
        """
        keys = self._ordered_keys()
        candidates = list(keys)
        if max_chars > 0:
            def _total(ks: list[str]) -> int:
                return sum(len(self._blocks[k].text) for k in ks)
            for key in reversed(keys):
                if _total(keys) <= max_chars:
                    break
                if not self._blocks[key].pinned:
                    keys.remove(key)
            else:
                # 循环走完仍未达标：剩下的都是 pinned（persona 通常就在里面）。
                # 不静默超预算——调用方得知道这个预算配不出来。
                over = _total(keys) - max_chars
                if over > 0:
                    warnings.warn(
                        f"system 预算 {max_chars} 字配不出来：未 pinned 的层已全部摘除，"
                        f"剩下的 pinned 层共 {_total(keys)} 字（超 {over} 字）。"
                        f"要么放宽 max_chars，要么别再 pin 这么多层。",
                        RuntimeWarning, stacklevel=2)

        if trace is not None:
            trace.update({
                "max_chars": max_chars,
                "layers": [{"key": k, "chars": len(self._blocks[k].text),
                            "pinned": self._blocks[k].pinned, "kept": k in keys}
                           for k in candidates],
                "trimmed": [k for k in candidates if k not in keys],
                "system_chars": sum(len(self._blocks[k].text) for k in keys),
            })
        messages: list[dict] = [
            {"role": "system", "content": self._blocks[key].text} for key in keys
        ]
        for raw in history or []:
            if not isinstance(raw, dict):
                continue
            role = str(raw.get("role", "") or "").strip().lower()
            content = str(raw.get("content", "") or "").strip()
            if role in ("user", "assistant") and content:
                messages.append({"role": role, "content": content})

        packet = str(execution_packet or "").strip()
        if packet:
            for idx in range(len(messages) - 1, -1, -1):
                if messages[idx].get("role") == "user":
                    messages[idx]["content"] = (
                        str(messages[idx].get("content", "") or "").rstrip() + "\n\n" + packet
                    )
                    break
            else:
                raise ValueError(
                    "execution_packet 没有可贴的 user 消息（history 里没有 user）。\n"
                    "本轮那句话还没进 messages 时，请不要在这里传 packet：\n"
                    "  · 用 build_workspace_messages(...) 的 execution_packet 参数，它会贴到本轮 user 上；\n"
                    "  · 或自己 append 本轮 user 之后再贴。\n"
                    "静默丢弃执行指令是不允许的——那会让「模型没遵守」变成查不出来的现象。"
                )
        return messages


def build_workspace_messages(
    char: str,
    user_text: str,
    *,
    persona: str | None = None,
    persona_provider: Callable | None = None,
    blocks: list[tuple[str, str] | ContextBlock] | None = None,
    history: list[dict] | None = None,
    execution_packet: str = "",
    session_id: str | None = None,
    include_turn_logic: bool = True,
    max_chars: int = 0,
    now=None,
    evidence_context: TemporalEvidenceContext | Mapping[str, Any] | None = None,
    evidence_layer: str = "on_demand_evidence",
    evidence_pinned: bool = False,
    include_evidence_provenance: bool = True,
    locale: str = "zh",
    trace: dict | None = None,
) -> list[dict]:
    """Assemble persona, external blocks, history and the current user turn.

    An explicit persona string (including an empty string) takes precedence over a
    persona block. Otherwise call persona_provider(char, user_text), or resolve a
    loaded actor. Opaque actors need no persona. Pin the selected persona and append
    the execution packet to the current user message after applying the system budget.
    """
    ws = ContextWorkspace()
    layers = [b if isinstance(b, ContextBlock) else ContextBlock(*b) for b in blocks or []]
    if persona is None:
        persona = next((b.text for b in reversed(layers) if b.key == "persona"), None)
    if persona is None and persona_provider is not None:
        persona = persona_provider(char, user_text)
    if persona is None and resolve_actor(char):
        from .assemble import build_system_prompt
        persona = build_system_prompt(char, user_text, session_id=session_id,
                                      include_turn_logic=include_turn_logic, now=now)
    if persona:
        ws.add("persona", persona, pinned=True)
    if evidence_context is not None:
        ws.add_evidence_context(
            evidence_context,
            key=evidence_layer,
            pinned=evidence_pinned,
            include_provenance=include_evidence_provenance,
            locale=locale,
        )
    for block in layers:
        if block.key != "persona":
            ws.add(block.key, block.text, pinned=block.pinned)

    # packet 由这里贴到本轮 user 上，所以不给 assemble 传（它只会贴到历史里那条 user）。
    messages = ws.assemble(history=history, max_chars=max_chars, trace=trace)

    current = str(user_text or "").rstrip()
    packet = str(execution_packet or "").strip()
    if packet:
        current = f"{current}\n\n{packet}" if current else packet
    messages.append({"role": "user", "content": current})
    if trace is not None:
        trace["history_messages"] = len(messages) - 1 - sum(
            1 for m in messages if m["role"] == "system")
        trace["packet_on_current_user"] = bool(packet)
        trace["evidence_layer"] = evidence_layer if evidence_context is not None else None
    return messages


# ── 事实选择器 ─────────────────────────────────────────────────────────────
#
# 以下常量全部是实测调校值。
# 词表：通用时间词是路由信号，不是话题证据——连同分词器可能切出的
# 2/3-gram 一起排除，否则长 CJK 串会通过子串把它们带回来。
_STOP_TOKENS = {
    "你", "我", "他", "她", "它", "访客", "用户", "角色", "之前", "刚才", "现在",
    "今天", "这个", "那个", "到底", "怎么", "什么", "时候", "记得", "说过", "还是",
    "已经", "一下", "一个", "的话", "那么", "然后", "可以", "不是", "不要", "回应",
    "这几天", "这几", "几天", "最近", "刚刚", "明天", "昨天", "前天", "后天", "上次",
    "上周", "下周", "这周", "本周", "早上", "晚上", "中午", "下午", "学校",
}

# 强弱重叠边界（2026-08-16 事实工作区审计 finding 2.2）：
# 单个共享 bigram 得分 min(4,2)/2 + 0.65 = 1.65，一个 trigram 2.15。
# 低于阈值保留参选资格，但拿不到任何加权——泛词碰撞不许靠
# 渠道/类型/stacked bonus 混进前排。
_MIN_LEXICAL_OVERLAP = 2.0

_KIND_BONUS = {"correction": 9.0, "commitment": 6.5, "open_thread": 5.0, "fact": 1.0}

# 渠道加权（2026-07-27 审计调校：memory_recall 曾低到 0.2，
# 真实日志里 0/10 条记忆能被选中，提到 0.8 后恢复竞争力）。
_CHANNEL_BONUS = {
    "turn_fact": 2.0, "today_fact": 1.6, "schedule_recall": 2.2,
    "historical_recap": 0.8, "daily_continuity": 1.0, "memory_recall": 0.8,
    "user_profile": 0.5,
    "assistant_history": 1.0, "visual_history": 0.8,
    "scratchpad": 0.1, "external_evidence": 0.3,
}


@dataclass(frozen=True)
class FactRecord:
    """一条候选事实。`kind` ∈ fact / commitment / open_thread / correction。"""

    text: str
    kind: str = "fact"
    channel: str = "turn_fact"
    created_at_ms: int = 0
    canonical_key: str = ""
    id: str = ""
    pinned: bool = False
    fatigue_exempt: bool = False


def topic_tokens(value: str) -> set[str]:
    """话题词表：英文词原样收录，CJK 串切 2/3-gram（≤4 字的整词也收）。

    ⚠️ **已知盲区：单个汉字不成词**（正则要求 ≥2 个 CJK 字符）。所以「猫」「雨」
    「伞」这类一字话题产不出任何 token，`overlap_score` 直接返回 0，那条事实在
    词面通道里等于不存在——对乐奈这种以「猫」为核心的语域是实打实的漏召回。
    要覆盖这类词，得靠向量通道（本仓库未收录，见 docs/context-workspace.md）或在词表里补双字写法
    （「野猫」「下雨」）。改分词口径会让下面那批实测调校值失效，所以这里只记录、
    不擅自放宽。
    """
    text = re.sub(r"https?://\S+", " ", str(value or "").lower())
    tokens: set[str] = set()
    for word in re.findall(r"[a-z0-9_\-]{2,}|[一-鿿]{2,}", text):
        if word in _STOP_TOKENS:
            continue
        if re.fullmatch(r"[一-鿿]+", word):
            if len(word) <= 4:
                tokens.add(word)
            for size in (2, 3):
                for idx in range(max(0, len(word) - size + 1)):
                    gram = word[idx:idx + size]
                    if gram not in _STOP_TOKENS:
                        tokens.add(gram)
        else:
            tokens.add(word)
    return tokens


def overlap_score(query_tokens: set[str], text: str) -> float:
    """查询与一条事实的词汇重叠分（0 ~ 12）。"""
    if not query_tokens:
        return 0.0
    record_tokens = topic_tokens(text)
    if not record_tokens:
        return 0.0
    shared = query_tokens & record_tokens
    if not shared:
        return 0.0
    weighted = sum(min(4, len(token)) for token in shared)
    return min(12.0, weighted / 2.0 + len(shared) * 0.65)


def recency_score(newest_ts: int, ts: int) -> float:
    """新近度六档：相对候选集里最新记录的年龄（15 分钟内 2.5 → 两周以上 0.1）。"""
    if newest_ts <= 0 or ts <= 0:
        return 0.0
    age_ms = max(0, newest_ts - ts)
    hour = 60 * 60 * 1000
    day = 24 * hour
    if age_ms <= 15 * 60 * 1000:
        return 2.5
    if age_ms <= 6 * hour:
        return 2.0
    if age_ms <= day:
        return 1.5
    if age_ms <= 3 * day:
        return 1.0
    if age_ms <= 14 * day:
        return 0.5
    return 0.1


def _norm_text(value: str) -> str:
    return re.sub(r"\W+", "", str(value or "").lower())


def _canonical_priority(row: dict) -> tuple:
    return row.get("kind") == "correction", int(row.get("recency_ts", row.get("created_at_ms")) or 0), row["score"]


def _fatigue(row: dict, ledger: Mapping, shadow: Mapping) -> float:
    if (row.get("pinned") or row.get("fatigue_exempt") or row.get("kind") == "correction"
            or row.get("channel") in {"schedule_recall", "gossip"}):
        return 1.0
    identity = row["_id"]
    usage = ledger.get(identity, {})
    feedback = shadow.get(identity, {})
    seen = int(usage.get("seen", usage.get("count", 0)))
    consumed = max(int(usage.get("consumed", 0)), int(feedback.get("consumed", feedback.get("consumed_count", 0))))
    if seen < 3 or consumed:
        return 1.0
    if seen >= 5 and row["_overlap"] < 3.0:
        return 0.0
    return 0.65 ** min(seen - 2, 6)


def select_facts(
    query: str,
    records: list[FactRecord] | list[dict],
    *,
    channel_bonus: Mapping[str, float] | None = None,
    max_records: int = 10,
    max_chars: int = 3200,
    injection_ledger: Mapping[str, Mapping] | None = None,
    consumption_shadow: Mapping[str, Mapping] | None = None,
    topic_reopen: bool = False,
    explicit_recall: bool = False,
    fatigue_enabled: bool = True,
    trace: dict | None = None,
) -> list[dict]:
    """Rank factual candidates under count and character budgets.

    Ledger keys use the fact id, falling back to its canonical key or full text.
    Resolve canonical winners before filtering, even if the winner cannot be injected.
    The canonical duplicate count measures explicit keys. Trace reasons also identify
    legacy normalized-text duplicates. Optional diagnostics never enter selected facts.
    """
    rows: list[dict] = []
    for raw in records or []:
        row = vars(raw).copy() if isinstance(raw, FactRecord) else dict(raw)
        row["text"] = str(row.get("text", "") or "").strip()
        rows.append(row)

    bonuses = {**_CHANNEL_BONUS, **(channel_bonus or {})}
    query_tokens = topic_tokens(str(query or ""))
    newest_ts = max((int(row.get("created_at_ms", 0) or 0) for row in rows if row["text"]), default=0)
    winners = {}
    for row in rows:
        kind = str(row.get("kind", "") or "fact")
        channel = str(row.get("channel", "") or "turn_fact")
        overlap = overlap_score(query_tokens, row["text"])
        recency = recency_score(newest_ts, int(row.get("created_at_ms", 0) or 0)) if row["text"] else 0
        score = overlap + recency
        if overlap >= _MIN_LEXICAL_OVERLAP:
            score += _KIND_BONUS.get(kind, 1.0) + bonuses.get(channel, 0.0)
        row["score"] = round(score, 3)
        row["_overlap"] = overlap
        key = str(row.get("canonical_key") or "").strip()
        row["canonical_key"] = key
        row["_id"] = str(row.get("id") or key or row["text"])
        row["_multiplier"] = 1.0
        if row["text"] and len(key) >= 3 and (
                key not in winners or _canonical_priority(row) > _canonical_priority(winners[key])):
            winners[key] = row

    decay = fatigue_enabled and injection_ledger is not None and not (topic_reopen or explicit_recall)
    ranked = []
    canonical_duplicates = 0
    for row in rows:
        if winners.get(row["canonical_key"], row) is not row:
            row["_status"] = "canonical_dedup"
            canonical_duplicates += 1
        elif row["_overlap"] <= 0:
            row["_status"] = "below_threshold"
        else:
            if decay:
                row["_multiplier"] = _fatigue(row, injection_ledger, consumption_shadow or {})
                row["score"] = round(row["score"] * row["_multiplier"], 3)
            if row["_multiplier"] == 0:
                row["_status"] = "fatigue_cooled"
            else:
                ranked.append(row)
    ranked.sort(key=lambda row: row["score"], reverse=True)

    selected: list[dict] = []
    seen: set[str] = set()
    total_chars = 0
    for row in ranked:
        norm = _norm_text(row["text"])
        if not norm:
            row["_status"] = "below_threshold"
            continue
        if norm in seen:
            row["_status"] = "canonical_dedup"
            row["_reason"] = "normalized_text"
            continue
        if len(selected) >= max_records or total_chars + len(row["text"]) > max_chars:
            row["_status"] = "budget_dropped"
            continue
        row["_status"] = "selected"
        seen.add(norm)
        total_chars += len(row["text"])
        selected.append({
            "text": row["text"], "kind": str(row.get("kind", "") or "fact"),
            "channel": str(row.get("channel", "") or "turn_fact"),
            "score": row["score"],
        })
    if trace is not None:
        facts = [{"id": r["_id"], "status": r["_status"], "score": r["score"],
                  "fatigue_multiplier": r["_multiplier"], "canonical_key": r["canonical_key"],
                  **({"reason": r["_reason"]} if r.get("_reason") else {})} for r in rows]
        trace.update(candidate_count=len(rows), selected_count=len(selected),
                     canonical_duplicate_count=canonical_duplicates,
                     fatigue_decayed_count=sum(0 < r["_multiplier"] < 1 for r in rows),
                     fatigue_cooled_count=sum(r["_status"] == "fatigue_cooled" for r in rows),
                     budget_dropped_count=sum(r["_status"] == "budget_dropped" for r in rows), facts=facts)
    return selected


def compute_dynamic_window_budget(
    history: Sequence[Mapping], *, base_messages: int = 14, base_chars: int = 6000,
    min_messages: int = 6, max_messages: int = 36, min_chars: int = 2000, max_chars: int = 9000,
    prev_factor: float = 1.0, short_ack: bool = False, high_density: bool = False, topic_shift: bool = False,
    enabled: bool = True,
) -> dict:
    """Scale both history budgets immediately on rising load and gradually on falling load."""
    sizes = [len(text) for row in history if (text := str(row.get("content") or "").strip())]
    avg = sum(sizes) / len(sizes) if sizes else 0.0
    if not enabled:
        return {"enabled": False, "factor": 1.0, "max_messages": base_messages, "max_chars": base_chars,
                "avg_chars": avg, "reason": "disabled"}
    raw = 1.0
    reasons = []
    if len(sizes) >= 6 and avg <= 90:
        raw = min(2.8, max(1.0, 108.0 / max(24.0, avg)))
        reasons.append("short_bubbles")
    if high_density:
        raw += 0.35
        reasons.append("high_density")
    if topic_shift:
        raw -= 0.25
        reasons.append("topic_shift")
    factor = max(raw, prev_factor - 0.20)
    if short_ack:
        factor = prev_factor
        reasons.append("short_ack")
    elif factor > raw:
        reasons.append("slow_decay")
    return {"enabled": True, "factor": factor, "avg_chars": avg, "reason": ",".join(reasons) or "base",
            "max_messages": min(max_messages, max(min_messages, round(base_messages * factor))),
            "max_chars": min(max_chars, max(min_chars, round(base_chars * factor)))}


__all__ = [
    "LAYER_ORDER", "ContextBlock", "ContextWorkspace", "EvidenceEnvelope",
    "TemporalEvidenceContext", "KnowledgeProjection",
    "coerce_temporal_evidence_context", "FactRecord",
    "build_workspace_messages", "overlap_score", "recency_score",
    "select_facts", "topic_tokens", "compute_dynamic_window_budget",
]
