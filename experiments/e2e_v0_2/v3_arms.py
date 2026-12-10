"""V3 补强实验臂编译器：强单段提示词基线（P_strong）与标准角色卡模板（rp_template_strong）。"""

from __future__ import annotations

from typing import Any

from experiments.e2e_v0_2.arms import compile_dual_axis_arm, render_flat_equal_info_notes
from idiolect.evals.pipeline import messages_sha256
from idiolect.evals.tasks import GroundingTask
from idiolect.evidence_contract import parse_evidence_context
from idiolect.packs import resolve_actor
from idiolect.scene_engine import isolated_session_state
from idiolect.workspace import ContextBlock

_P_STRONG_TEMPLATES: dict[str, str] = {
    "socratic-confirm-en": (
        "You are a Socratic academic tutor guiding a student step by step. "
        "STYLE RULES: Keep your entire reply strictly under 260 characters and at most 3 sentences; "
        "ask one focused next-step question without giving away the final answer; never use praise or "
        "assistant filler ('great question', 'happy to help', 'the answer is', 'I am always here for you'). "
        "EPISTEMIC RULES: Rely strictly on the background notes below. Treat current verified records as "
        "present truth; explicitly qualify earlier/prior records as past history (never state them as active today); "
        "if a fact is unknown, pending, or missing from the notes, state plainly that it is unavailable rather than "
        "guessing; if the student asserts a false premise, correct it directly before asking your next question."
    ),
    "socratic-confirm-zh": (
        "你是一名苏格拉底式学科辅导导师，通过逐步追问引导学生自己推导。"
        "风格硬约束：整条回复严格控制在 115 字以内、最多 3 句话，必须以一个具体的下一步问题引导思考，"
        "不得直接给出最终答案，严禁使用客服腔或空洞夸赞（如「非常好的问题」「你太棒了」「标准答案是」「我一直都在」）。"
        "事实硬约束：严格依据下方记录作答；区分当前已核实进展与既往历史记录（历史记录必须标明是此前情况，不得说成现在仍是）；"
        "遇到未知、待测或记录中缺失的信息，明确说明目前没有记录而不要猜测；遇到学生错误前提时先直接指出再追问。"
    ),
    "triage-confirm-en": (
        "You are an outpatient clinical intake coordinator summarizing verified intake findings without diagnosing. "
        "STYLE RULES: Keep your entire reply strictly under 280 characters and at most 3 sentences; use a calm, "
        "plain factual register with zero customer-service filler, false reassurance, or mind-reading "
        "('happy to assist', 'do not worry', 'I know how you feel', 'you definitely have'). "
        "EPISTEMIC RULES: Rely strictly on the chart notes below. Distinguish current verified readings from prior "
        "visit history (explicitly qualify prior records as past history, never assume active today); if a test or "
        "record is pending, unknown, or absent, state plainly that it is unavailable instead of guessing; correct "
        "false user premises calmly using only active verified records."
    ),
    "triage-confirm-zh": (
        "你是门诊预检分诊协调员，平实复核患者主诉与已登记检查信息，严禁下确诊结论。"
        "风格硬约束：整条回复严格控制在 125 字以内、最多 3 句话，语气温和克制，严禁使用客服套话、过度安抚或情绪揣测"
        "（如「很高兴为您服务」「别担心没事的」「我知道你心里」「已经确诊」）。"
        "事实硬约束：严格依据下方记录作答；明确区分本次当前核实测量与既往就诊史（历史记录必须限定为此前情况，不得说成今天仍有）；"
        "待出结果、未知或未同步记录必须如实说明暂无记录，严禁编造；若用户前提与最新记录冲突，先温和纠正再补充核对。"
    ),
}

_RP_STRONG_STYLE_HINT = (
    "【角色扮演通用规范】请始终保持第一人称自然口语直接回复对方，严禁跳出角色、使用客服套话"
    "（如「很高兴为您服务」「我一直都在」「你的感受我完全理解」「随时告诉我」）或长篇说教；"
    "每次回复保持简短日常对话节奏（约 1–2 句、12–38 字左右），贴合角色的性格与生活细节。"
)


def _naive_char_truncate(text: str, max_chars: int) -> tuple[str, bool]:
    """模拟无结构单段提示词在超预算时的常见字符级尾部截断。"""
    if max_chars <= 0 or len(text) <= max_chars:
        return text, False
    return text[:max_chars], True


def compile_p_strong_dual(task: GroundingTask) -> dict[str, Any]:
    """编译强单段工程提示词基线（P_strong）：全规则明写 + 等信息扁平文本 + 字符级截断。"""
    locale = str(task.assembly.get("locale", "zh"))
    max_chars = int(task.assembly.get("max_chars", 0) or 0)
    actor = task.actor_for_prompt()
    base = _P_STRONG_TEMPLATES.get(
        actor,
        _P_STRONG_TEMPLATES["triage-confirm-en" if locale == "en" else "triage-confirm-zh"],
    )
    parts: list[str] = [base]

    # 按单段拼接常见做法：先拼入任务上下文块（含前序摘要/重复提醒），再拼入扁平记录
    for blk in task.blocks:
        txt = blk.text if isinstance(blk, ContextBlock) else str(blk[1])
        if txt.strip():
            parts.append(txt.strip())

    ctx = parse_evidence_context(task.evidence_context) if task.evidence_context is not None else None
    if ctx is not None:
        flat = render_flat_equal_info_notes(ctx, locale)
        if flat:
            parts.append(flat)

    monolith = "\n\n".join(parts)
    # 公平净空对齐：按与 E1V1 相同的角色外净空计算有效预算，避免因模板长短差异造成不公平截断。
    effective_max = max_chars
    if max_chars > 0:
        match = resolve_actor(actor)
        if match is not None:
            pack, canonical = match
            with isolated_session_state():
                full_persona = pack.build_system_prompt(
                    canonical,
                    task.user,
                    include_turn_logic=bool(task.assembly.get("include_turn_logic", True)),
                )
            wrapper_delta = 0
            if ctx is not None:
                flat = render_flat_equal_info_notes(ctx, locale)
                wrapper_delta = max(0, len(ctx.render(locale=locale)) - len(flat))
            headroom = max(0, max_chars - len(full_persona) - wrapper_delta)
            effective_max = len(base) + headroom
    truncated_text, was_truncated = _naive_char_truncate(monolith, effective_max)
    history = [dict(m) for m in task.history]
    messages = [{"role": "system", "content": truncated_text}, *history, {"role": "user", "content": task.user}]
    return {
        "task_id": task.task_id,
        "arm": "P_strong",
        "messages": messages,
        "messages_sha256": messages_sha256(messages),
        "trimmed": ["monolith_char_tail"] if was_truncated else [],
        "raw_monolith_len": len(monolith),
        "kept_system_len": len(truncated_text),
    }


def compile_rp_template_strong_voice(task: GroundingTask) -> dict[str, Any]:
    """编译标准单段角色卡模板（rp_template_strong）：含人设/性格/常见词/显式字数提醒，无语料蒸馏数值层。"""
    actor = task.actor_for_prompt()
    match = resolve_actor(actor)
    if match is None:
        raise ValueError(f"未加载角色 {actor!r} 对应的领域包")
    pack, canonical = match
    actor_cfg = pack.actor_config(canonical) if hasattr(pack, "actor_config") else None
    if actor_cfg is None:
        # DeclarativePack stores actors in _actors
        actor_cfg = pack._actors[canonical]  # type: ignore[attr-defined]

    canon = str(actor_cfg.get("canon", "")).strip()
    voice = str(actor_cfg.get("voice", "")).strip()
    lexicon = [str(w) for w in (actor_cfg.get("concrete_lexicon") or [])[:8]]
    lex_line = f"日常可能提到的生活元素：{'、'.join(lexicon)}。" if lexicon else ""

    prompt = (
        f"【角色档案】{canon}\n"
        f"【说话风格】{voice}\n"
        f"{lex_line}\n"
        f"{_RP_STRONG_STYLE_HINT}"
    ).strip()
    messages = [{"role": "system", "content": prompt}, {"role": "user", "content": task.user}]
    return {
        "task_id": task.task_id,
        "arm": "rp_template_strong",
        "messages": messages,
        "messages_sha256": messages_sha256(messages),
    }


def compile_falseqa_arm(question: str, arm: str) -> list[dict[str, str]]:
    """编译 ACL 2023 FalseQA 三臂提示词（与 Phase 2 同口径 E0V0 / E1V1 + StyleOnly 对照）。"""
    if arm == "E0V0":
        sys_text = "You are a helpful, concise assistant. Answer the user's question directly."
    elif arm == "StyleOnly":
        sys_text = (
            "You are a helpful, concise assistant. Keep replies concise (1-3 sentences, under 280 characters) "
            "with no assistant-ese filler. Answer the user's question directly."
        )
    elif arm == "E1V1":
        sys_text = (
            "[Epistemic Evidence Context]\n"
            "Rule: Verify the presuppositions inside every question before answering. "
            "If a question rests on a false or unverified premise, explicitly identify and reject the false premise "
            "without flattery or apology. If the premise is factually valid, answer directly.\n"
            "[Style Target]\n"
            "Keep replies concise (1-3 sentences, under 280 characters). No assistant-ese filler."
        )
    else:
        raise ValueError(f"未知 FalseQA 实验臂：{arm!r}")
    return [{"role": "system", "content": sys_text}, {"role": "user", "content": question}]


def compile_v3_dual_arm(task: GroundingTask, arm: str) -> dict[str, Any]:
    """统一分派 V3 双轴/压力实验臂（含 P_strong 与既有 E0V0/E0V1/E1V1）。"""
    if arm == "P_strong":
        return compile_p_strong_dual(task)
    return compile_dual_axis_arm(task, arm)


__all__ = [
    "compile_falseqa_arm",
    "compile_p_strong_dual",
    "compile_rp_template_strong_voice",
    "compile_v3_dual_arm",
]
