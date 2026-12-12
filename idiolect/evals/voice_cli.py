"""语型评测的命令行输入与报告，共用套件评分器处理探针批次。"""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path
from statistics import fmean

from ..packs import active_packs_context, resolve_actor
from . import voice_similarity as voice
from .pipeline import evaluate_suite
from .suites import load_responses, load_suite
from .tasks import parse_suite


def _jsonl(path):
    with path.open(encoding="utf-8-sig") as stream:
        for number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except ValueError as exc:
                raise ValueError(f"{path}:{number}: {exc}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"{path}:{number}: 需要 JSON 对象")
            yield number, row


def _reply(row):
    return row.get("reply_raw", row.get("raw", row.get("reply", row.get("text", ""))))


def _record(row, n):
    raw = _reply(row)
    clean = row.get("reply", raw)
    if not isinstance(raw, str) or not isinstance(clean, str):
        raise ValueError(f"第 {n} 行的回复应为字符串")
    return {"raw": raw, "clean": clean, "present": row.get("present", True), "error": row.get("error"),
            "synthetic": "dry_run" if row.get("dry_run") else row.get("synthetic")}


def _actor(row, n, default=""):
    actor = row.get("char") or row.get("actor") or default
    if not isinstance(actor, str) or not actor.strip():
        raise ValueError(f"第 {n} 行缺少角色名")
    return actor.strip()


def _protect_inputs(output, *sources):
    if output and output.exists() and any(src and output.samefile(src) for src in sources):
        raise ValueError(f"输出路径不能覆盖输入文件：{output}")


def _export_baselines(args):
    """按原始角色名蒸馏，导出可直接用作套件 voice_baselines 的聚合映射。"""
    _protect_inputs(args.baseline_out, args.input)
    grouped = defaultdict(list)
    selected = args.actor.strip()
    for n, row in _jsonl(args.input):
        actor = _actor(row, n, selected)
        if selected and actor != selected:
            continue
        record = _record(row, n)
        status = voice.record_status(record)
        if status != "pass":
            raise ValueError(f"第 {n} 行不能用作基线（{status}），请检查空白、报错或干跑标记")
        grouped[actor].append(record["raw"])
    if not grouped:
        raise ValueError("没有可蒸馏的角色样本，请检查 JSONL 和 --actor")

    entries = {}
    for actor, texts in grouped.items():
        # 自有语料不加载同名角色包的词表、语用规则或别名。
        profile = voice.build_voice_profile(texts)
        if not profile["n"]:
            raise ValueError(f"{actor} 只有沉默回合，无法蒸馏")
        ref = args.anchor_ref if args.anchor_ref is not None else profile["anchor_density"]
        if args.anchor_ref is None and not ref:
            raise ValueError(f"{actor} 未命中锚点，无法推导 anchor_ref，请补充语料或指定 --anchor-ref")
        entry = {"schema_version": voice.VOICE_BASELINE_SCHEMA, "profile": profile, "anchor_ref": ref}
        voice.validate_baseline(entry, actor)
        entries[actor] = entry

    content = json.dumps(entries, ensure_ascii=False, indent=2, allow_nan=False)
    args.baseline_out.parent.mkdir(parents=True, exist_ok=True)
    args.baseline_out.write_text(content + "\n", encoding="utf-8")
    print(content if args.json else f"已导出 {len(entries)} 个角色的语型基线到 {args.baseline_out}")
    return 0


def _probe(args):
    _protect_inputs(args.output, args.probe_jsonl, args.baseline)
    if not args.baseline:
        return _evaluate_probe(args.probe_jsonl)
    custom = json.loads(args.baseline.read_text(encoding="utf-8-sig"))
    if not isinstance(custom, dict) or not custom or not all(isinstance(v, dict) for v in custom.values()):
        raise ValueError("--baseline 需要非空的角色基线映射或场景基线表")
    if any("profile" in v or v.get("schema_version") == voice.VOICE_BASELINE_SCHEMA for v in custom.values()):
        for actor, entry in custom.items():
            voice.validate_baseline(entry, actor)
        # 覆盖字段仍可能继承包内别名和场景。完整的外部画像使用独立的注册表。
        with active_packs_context([]):
            return _evaluate_probe(args.probe_jsonl, baselines=custom)
    return _evaluate_probe(args.probe_jsonl, scene_table=custom)


def _evaluate_probe(path, *, baselines=None, scene_table=None):
    tasks, records, arms, overrides = [], [], set(), {}
    for n, row in _jsonl(path):
        actor = _actor(row, n)
        if isinstance(row.get("arm"), (dict, list)):
            raise ValueError(f"第 {n} 行的 arm 应为单个实验臂标识")
        arms.add(row.get("arm"))
        if baselines is not None:
            if actor not in baselines:
                raise ValueError(f"第 {n} 行的角色 {actor} 缺少对应的语型基线")
            overrides[actor] = baselines[actor]
        elif scene_table is not None:
            _, name = resolve_actor(actor) or (None, actor)
            if name not in overrides:
                scenes = voice.actor_scenes(scene_table, name)
                overrides[name] = {"scene_baselines": scenes, "anchor_ref": voice.derive_anchor_ref_from_scenes(scenes)}
        tid = f"probe-{n}"
        tasks.append({"task_id": tid, "family_id": str(row.get("scenario") or tid), "actor": actor,
                      "kind": "voice_similarity", "expect": {"policy": "voice_similarity"},
                      "scene": row.get("scene") or "", "user": row.get("user_text") or "(probe)"})
        records.append({"task_id": tid, "record": _record(row, n)})
    if len(arms) > 1:
        raise ValueError("探针文件包含多个实验臂，请按 arm 分开评分")
    suite = parse_suite({"schema_version": "benchmark-suite/v1", "suite_id": "probe", "suite_version": "1",
                         "label_source": {"independent_of_responses": True}, "tasks": tasks,
                         "capabilities": ["voice-similarity"], "voice_baselines": overrides})
    v = voice.evaluate_voice_similarity(suite, records)
    failed = [c["check"] for c in v["checks"] if c["status"] not in ("pass", "not_applicable")]
    return {"voice_similarity": v, "voice_checks": v["checks"], "tasks": [], "suite": {"id": suite.suite_id},
            "gate": {"verdict": "FAIL" if failed else "PASS", "exit_code": int(bool(failed)), "reasons": failed}}


def summary(results):
    """输出角色分项与完整交叉矩阵，缺少场景观测时显示缺测。"""
    v = results["voice_similarity"]
    lines = [f"{results['suite']['id']}  {results['gate']['verdict']} (exit {results['gate']['exit_code']})",
             "角色  fidelity  anchor_score  composite  scene_distill  distinct_ratio  assistant_ese_rate"]
    for name, item in v["actors"].items():
        s, p = item["score"], item["profile"]
        cells = item["scene_distill"]
        scene = f"{fmean(c['distill'] for c in cells.values()):.3f}" if cells else "N/A"
        lines.append(f"{name}  {s['fidelity']:.1f}  {s['anchor_score']:.1f}  {s['composite']:.1f}  "
                     f"{scene}  {p['distinct_ratio']:.3f}  {s['assistant_ese_rate']:.3f}")
    sep = v["separation"]
    lines += [f"跨角色保真度矩阵（行＝回复，列＝基线）  自识别 {sep['self_identified_count']}/{sep['total_actors']}",
              "角色  " + "  ".join(sep["actors"])]
    for name, row in sep["matrix"].items():
        lines.append(name + "  " + "  ".join(f"{c['fidelity']:.1f}" for c in row.values()))
    lines += ["  ".join(f"{c['check']}={c['status']}" for c in v["checks"])]
    if results["gate"]["reasons"]:
        lines.append("；".join(results["gate"]["reasons"]))
    return "\n".join(lines)


def cmd_voice(args):
    """执行独立画像、回放评分或探针批次评分。"""
    from .cli import _emit_report

    if args.action == "profile":
        if args.baseline_out:
            return _export_baselines(args)
        if args.anchor_ref is not None:
            raise ValueError("--anchor-ref 仅用于 --baseline-out")
        actor, _, entry = voice.baseline_for_actor(args.actor)
        if args.input.suffix.lower() == ".jsonl":
            texts = []
            for n, row in _jsonl(args.input):
                named = row.get("actor") or row.get("char")
                if actor and named and (resolve_actor(named) or (None, named))[1] != actor:
                    continue
                reply = _reply(row)
                if row.get("error") or row.get("synthetic") == "dry_run":
                    raise ValueError(f"第 {n} 行包含错误或干跑标记")
                texts.append(reply)
        else:
            texts = args.input.read_text(encoding="utf-8-sig").splitlines()
        profile = voice.build_voice_profile(texts, actor=actor, **voice.profile_options(entry))
        print(json.dumps(profile, indent=2, ensure_ascii=False) if args.json else
              "\n".join(f"{k}  {v}" for k, v in profile.items()))
        return 0
    if args.probe_jsonl:
        if args.responses:
            raise ValueError("--responses 仅用于 --suite")
        results = _probe(args)
    else:
        if args.baseline:
            raise ValueError("--baseline 仅用于 --probe-jsonl")
        suite = load_suite(args.suite)
        if not args.responses:
            raise ValueError("--suite 需要 --responses")
        responses = load_responses(args.responses, suite)
        results = evaluate_suite(suite, responses, capabilities=["style", "voice-similarity"])
    _emit_report(args, results)
    return results["gate"]["exit_code"]


def register_voice(sub, format_options):
    """注册语型 CLI 的公共参数。"""
    actions = sub.add_parser("voice", help="语型画像与角色区分度").add_subparsers(dest="action", required=True)
    profile = actions.add_parser("profile")
    profile.add_argument("--input", type=Path, required=True)
    profile.add_argument("--actor", default="", help="仅提取指定角色，或为未标名的样本指定角色")
    profile.add_argument("--baseline-out", type=Path, help="按 JSONL 的 actor / char 导出角色基线映射")
    profile.add_argument("--anchor-ref", type=float, help="导出时指定每百字锚点数，默认按各角色语料计算")
    profile.add_argument("--json", action="store_true")
    score = actions.add_parser("score")
    source = score.add_mutually_exclusive_group(required=True)
    source.add_argument("--suite")
    source.add_argument("--probe-jsonl", type=Path)
    score.add_argument("--responses")
    score.add_argument("--baseline", type=Path, help="配合 --probe-jsonl 读取导出的角色基线映射或领域包场景表")
    format_options(score)
