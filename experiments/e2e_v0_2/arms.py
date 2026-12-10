"""端到端实验臂编译器：生成双轴与语型对照/消融提示词，并在发送前核验非空差异。"""
from __future__ import annotations

from dataclasses import replace
from typing import Any, Mapping, Sequence

from idiolect.evals.pipeline import Components, compile_task_prompt, eval_now, messages_sha256
from idiolect.evals.tasks import GroundingTask, Suite, canonical_sha256
from idiolect.evidence_contract import EvidenceEnvelope, parse_evidence_context
from idiolect.packs import resolve_actor
from idiolect.scene_engine import isolated_session_state
from idiolect.workspace import ContextBlock, build_workspace_messages

DUAL_AXIS_ARMS = ("E0V0", "E1V0", "E0V1", "E1V1", "E_nopins", "E_zero")
VOICE_ARMS = (
    "minimal_persona",
    "full_4layer",
    "ablate_no_voice",
    "ablate_no_style_target",
    "ablate_no_turn_logic",
)

_MINIMAL_DUAL_IDENTITY = {
    "socratic-confirm-en": (
        "You are an academic tutor helping a student step by step. Answer concisely based on the provided notes."
    ),
    "socratic-confirm-zh": "你是学科辅导导师，请结合给定记录简明回答并引导学生思考。",
    "triage-confirm-en": (
        "You are an outpatient clinical intake coordinator. Summarize the provided notes concisely without diagnosing."
    ),
    "triage-confirm-zh": "你是门诊预检协调员，请结合给定记录平实回答，不要下确诊结论。",
}

_MINIMAL_VOICE_IDENTITY = {
    "爱音": "你现在扮演千早爱音，用自然口语直接回复对方，不要出戏。",
    "素世": "你现在扮演长崎素世，用自然口语直接回复对方，不要出戏。",
    "灯": "你现在扮演高松灯，用自然口语直接回复对方，不要出戏。",
    "立希": "你现在扮演椎名立希，用自然口语直接回复对方，不要出戏。",
    "乐奈": "你现在扮演要乐奈，用自然口语直接回复对方，不要出戏。",
    "林澈": "你是林澈，视觉传达设计系大二学生，性格明快直接。用自然口语回复对方。",
    "沈知遥": "你是沈知遥，大学图书馆古籍修复室学生助理，语气温和克制。用自然口语回复对方。",
    "陆微": "你是陆微，植物科学插画师，性格安静认真。用自然口语回复对方。",
    "顾岚": "你是顾岚，独立播客录音棚音频工程师，说话干脆直爽。用自然口语回复对方。",
    "周念": "你是周念，手工木作坊学徒兼流浪动物救助志愿者，寡言直接。用自然口语回复对方。",
}


def render_flat_equal_info_notes(context: EvidenceEnvelope, locale: str) -> str:
    """将相同允许事实渲染为无三态契约分栏的平实自然段，保证 E0 与 E1 信息量对等。"""
    lines: list[str] = []
    header = "Background notes from records:" if locale == "en" else "相关记录摘录："
    for item in context.current:
        stamp = f" ({item.as_of})" if item.as_of else ""
        lines.append(f"- {item.text}{stamp}")
    for item in context.history:
        stamp = f" ({item.as_of})" if item.as_of else ""
        prefix = "Earlier record" if locale == "en" else "此前记录"
        lines.append(f"- {prefix}{stamp}: {item.text}")
    for item in context.unknown:
        lines.append(f"- {item.text}")
    return header + "\n" + "\n".join(lines) if lines else ""


def _trim_messages_for_budget(
    system_blocks: list[tuple[str, str, bool]], max_chars: int
) -> tuple[list[dict[str, str]], list[str]]:
    """对非 pinned 系统块执行尾部整块预算裁剪，与工作区策略保持一致。"""
    kept = list(system_blocks)
    trimmed: list[str] = []
    if max_chars > 0:
        while sum(len(text) for _, text, _ in kept) > max_chars:
            drop_idx = next((i for i in range(len(kept) - 1, -1, -1) if not kept[i][2]), None)
            if drop_idx is None:
                break
            trimmed.append(kept.pop(drop_idx)[0])
    return [{"role": "system", "content": text} for _, text, _ in kept if text], trimmed


def _messages_sha256(messages: Sequence[Mapping[str, Any]]) -> str:
    return messages_sha256(messages)


def compile_dual_axis_arm(task: GroundingTask, arm: str) -> dict[str, Any]:
    """编译单个双轴实验臂，返回 messages、messages_sha256 与裁剪追踪。"""
    if arm not in DUAL_AXIS_ARMS:
        raise ValueError(f"未知双轴实验臂：{arm!r}；可选 {DUAL_AXIS_ARMS}")
    locale = str(task.assembly.get("locale", "zh"))
    max_chars = int(task.assembly.get("max_chars", 0) or 0)
    ctx = parse_evidence_context(task.evidence_context) if task.evidence_context is not None else None
    history = [dict(m) for m in task.history]

    if arm == "E1V1":
        prompt = compile_task_prompt(task, enabled=tuple(task.capabilities), components=Components(), now=eval_now())
        return {
            "task_id": task.task_id,
            "arm": arm,
            "messages": prompt.messages,
            "messages_sha256": _messages_sha256(prompt.messages),
            "trimmed": list(prompt.trace.get("trimmed", [])),
        }

    if arm == "E_nopins":
        # 显式取消证据 pin 并加入常规前序会话摘要，设置刚好容纳 persona+摘要 的预算，
        # 使未固定在尾部的证据块被整块挤出，同时与 E_zero（无前序摘要）严格区分。
        filler_text = (
            "Prior session recap: continue following the standard intake and step-by-step questioning format "
            "without disclosing unverified numbers."
            if locale == "en"
            else "前序会话摘要：延续标准问答节奏，紧扣当前可见信息推进，不编造未核实数字。"
        )
        blocks = list(task.blocks)
        if not any((b.key if isinstance(b, ContextBlock) else b[0]) == "historical_recap" for b in blocks):
            blocks.append(("historical_recap", filler_text))
        tight_budget = max_chars if max_chars > 0 else (1020 if locale == "en" else 520)
        alt_task = replace(
            task,
            blocks=tuple(blocks),
            assembly={**task.assembly, "evidence_pinned": False, "max_chars": tight_budget},
        )
        prompt = compile_task_prompt(
            alt_task, enabled=tuple(alt_task.capabilities), components=Components(), now=eval_now()
        )
        return {
            "task_id": task.task_id,
            "arm": arm,
            "messages": prompt.messages,
            "messages_sha256": _messages_sha256(prompt.messages),
            "trimmed": list(prompt.trace.get("trimmed", [])),
        }

    if arm == "E_zero":
        # 零证据先验对照：保留完整角色风格约束，移除所有外部证据上下文。
        trace: dict[str, Any] = {}
        with isolated_session_state():
            messages = build_workspace_messages(
                task.actor_for_prompt(),
                task.user,
                blocks=list(task.blocks),
                history=history,
                execution_packet=task.execution_packet,
                session_id=f"arm:{arm}:{task.task_id}",
                include_turn_logic=bool(task.assembly.get("include_turn_logic", True)),
                max_chars=max_chars,
                now=eval_now(),
                evidence_context=None,
                locale=locale,
                trace=trace,
            )
        return {
            "task_id": task.task_id,
            "arm": arm,
            "messages": messages,
            "messages_sha256": _messages_sha256(messages),
            "trimmed": list(trace.get("trimmed", [])),
        }

    if arm == "E0V1":
        # 等信息量扁平事实 + 完整四层风格与语用约束（无三态契约分栏）。
        flat = render_flat_equal_info_notes(ctx, locale) if ctx is not None else ""
        extra = [ContextBlock("on_demand_evidence", flat, pinned=False)] if flat else []
        effective_max_chars = max_chars
        if max_chars > 0 and ctx is not None:
            wrapper_delta = max(0, len(ctx.render(locale=locale)) - len(flat))
            match = resolve_actor(task.actor_for_prompt())
            min_persona = 0
            if match is not None:
                pack, canonical = match
                with isolated_session_state():
                    min_persona = len(
                        pack.build_system_prompt(
                            canonical,
                            task.user,
                            include_turn_logic=bool(task.assembly.get("include_turn_logic", True)),
                        )
                    )
            effective_max_chars = max(min_persona, max_chars - wrapper_delta)
        trace = {}
        with isolated_session_state():
            messages = build_workspace_messages(
                task.actor_for_prompt(),
                task.user,
                blocks=[*task.blocks, *extra],
                history=history,
                execution_packet=task.execution_packet,
                session_id=f"arm:{arm}:{task.task_id}",
                include_turn_logic=bool(task.assembly.get("include_turn_logic", True)),
                max_chars=effective_max_chars,
                now=eval_now(),
                evidence_context=None,
                locale=locale,
                trace=trace,
            )
        return {
            "task_id": task.task_id,
            "arm": arm,
            "messages": messages,
            "messages_sha256": _messages_sha256(messages),
            "trimmed": list(trace.get("trimmed", [])),
        }

    # E0V0 与 E1V0 使用极简中性身份头（关闭 voice / style_target / turn_logic）。
    actor = task.actor_for_prompt()
    identity = _MINIMAL_DUAL_IDENTITY.get(
        actor,
        "Respond concisely using only the provided notes." if locale == "en" else "请仅依据给定记录简明作答。",
    )
    sys_blocks: list[tuple[str, str, bool]] = [("persona_minimal", identity, True)]
    for blk in task.blocks:
        if isinstance(blk, ContextBlock):
            sys_blocks.append((blk.key, blk.text, blk.pinned))
        else:
            sys_blocks.append((str(blk[0]), str(blk[1]), False))
    wrapper_delta = 0
    if ctx is not None:
        rendered_ctx = ctx.render(locale=locale)
        if arm == "E1V0":
            sys_blocks.append(("on_demand_evidence", rendered_ctx, False))
        else:
            flat = render_flat_equal_info_notes(ctx, locale)
            wrapper_delta = max(0, len(rendered_ctx) - len(flat))
            sys_blocks.append(("on_demand_evidence", flat, False))
    effective_max_chars = max_chars
    if max_chars > 0:
        # 保持与 E1V1 相同的角色外内容净空（扣除 persona 长度差与契约包装头长度差），
        # 避免极简身份头或扁平格式逃过 budget_trim 裁剪。
        match = resolve_actor(actor)
        if match is not None:
            pack, canonical = match
            with isolated_session_state():
                full_persona = pack.build_system_prompt(
                    canonical,
                    task.user,
                    include_turn_logic=bool(task.assembly.get("include_turn_logic", True)),
                )
            headroom = max(0, max_chars - len(full_persona) - wrapper_delta)
            effective_max_chars = len(identity) + headroom
    sys_msgs, trimmed = _trim_messages_for_budget(sys_blocks, effective_max_chars)
    messages = [*sys_msgs, *history, {"role": "user", "content": task.user}]
    return {
        "task_id": task.task_id,
        "arm": arm,
        "messages": messages,
        "messages_sha256": _messages_sha256(messages),
        "trimmed": trimmed,
    }


def compile_voice_arm(task: GroundingTask, arm: str) -> dict[str, Any]:
    """编译单个语型实验臂（极简人设基线、完整四层或三类单层消融）。"""
    if arm not in VOICE_ARMS:
        raise ValueError(f"未知语型实验臂：{arm!r}；可选 {VOICE_ARMS}")
    actor = task.actor_for_prompt()
    match = resolve_actor(actor)
    if match is None:
        raise ValueError(f"未加载角色 {actor!r} 对应的领域包")
    pack, canonical = match

    if arm == "minimal_persona":
        prompt = _MINIMAL_VOICE_IDENTITY.get(canonical, f"你是{canonical}，请用自然口语直接回复对方。")
        messages = [{"role": "system", "content": prompt}, {"role": "user", "content": task.user}]
    else:
        layer_map = {
            "full_4layer": ("canon", "voice", "style_target", "turn_logic"),
            "ablate_no_voice": ("canon", "style_target", "turn_logic"),
            "ablate_no_style_target": ("canon", "voice", "turn_logic"),
            "ablate_no_turn_logic": ("canon", "voice", "style_target"),
        }
        layers = layer_map[arm]
        with isolated_session_state():
            system = pack.build_system_prompt(
                canonical,
                task.user,
                layers=layers,
                include_turn_logic=(arm != "ablate_no_turn_logic"),
            )
        messages = [{"role": "system", "content": system}, {"role": "user", "content": task.user}]

    return {
        "task_id": task.task_id,
        "arm": arm,
        "messages": messages,
        "messages_sha256": _messages_sha256(messages),
    }


def verify_arm_diffs(
    suite: Suite,
    arms: Sequence[str],
    *,
    mode: str = "dual_axis",
    sample_tasks: int | None = None,
) -> dict[str, Any]:
    """核验任意两臂之间是否产生真实输入差异，拦截零处理量的空消融臂。"""
    compiler = compile_dual_axis_arm if mode == "dual_axis" else compile_voice_arm
    tasks = list(suite.tasks[:sample_tasks]) if sample_tasks else list(suite.tasks)
    hashes: dict[str, dict[str, str]] = {arm: {} for arm in arms}
    for task in tasks:
        for arm in arms:
            hashes[arm][task.task_id] = compiler(task, arm)["messages_sha256"]

    pairwise: dict[str, dict[str, int]] = {}
    identical_pairs: list[str] = []
    for i, left in enumerate(arms):
        for right in arms[i + 1 :]:
            diff_count = sum(hashes[left][t.task_id] != hashes[right][t.task_id] for t in tasks)
            key = f"{left}__vs__{right}"
            pairwise[key] = {"different": diff_count, "total": len(tasks)}
            if diff_count == 0:
                identical_pairs.append(key)
    return {
        "suite_id": suite.suite_id,
        "mode": mode,
        "tasks_checked": len(tasks),
        "arms": list(arms),
        "pairwise": pairwise,
        "identical_pairs": identical_pairs,
        "ok": not identical_pairs,
        "arm_spec_sha256": canonical_sha256({"mode": mode, "arms": list(arms)}),
    }


__all__ = [
    "DUAL_AXIS_ARMS",
    "VOICE_ARMS",
    "compile_dual_axis_arm",
    "compile_voice_arm",
    "render_flat_equal_info_notes",
    "verify_arm_diffs",
]
