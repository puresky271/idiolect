"""语型评测的命令行输入与报告，共用套件评分器处理探针批次。"""
from __future__ import annotations

import json
from pathlib import Path
from statistics import fmean

from ..packs import resolve_actor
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


def _probe(args):
    tasks, records, arms, overrides = [], [], set(), {}
    custom = json.loads(args.baseline.read_text(encoding="utf-8")) if args.baseline else None
    if args.baseline and not isinstance(custom, dict):
        raise ValueError("--baseline 需要场景基线对象")
    for n, row in _jsonl(args.probe_jsonl):
        actor = row.get("char") or row.get("actor")
        if not isinstance(actor, str) or not actor.strip():
            raise ValueError(f"第 {n} 行缺少角色名")
        arms.add(row.get("arm"))
        _, name = resolve_actor(actor) or (None, actor)
        if custom is not None and name not in overrides:
            scenes = voice.actor_scenes(custom, name)
            overrides[name] = {"scene_baselines": scenes, "anchor_ref": voice.derive_anchor_ref_from_scenes(scenes)}
        tid = f"probe-{n}"
        tasks.append({"task_id": tid, "family_id": str(row.get("scenario") or tid), "actor": actor,
                      "kind": "voice_similarity", "expect": {"policy": "voice_similarity"},
                      "scene": row.get("scene") or "", "user": row.get("user_text") or "(probe)"})
        reply = _reply(row)
        clean = row.get("reply", reply)
        if not isinstance(reply, str) or not isinstance(clean, str):
            raise ValueError(f"第 {n} 行的回复应为字符串")
        records.append({"task_id": tid, "record": {"raw": reply, "clean": clean, "present": True,
                        "error": row.get("error"), "synthetic": row.get("synthetic")}})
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
    profile.add_argument("--actor", default="")
    profile.add_argument("--json", action="store_true")
    score = actions.add_parser("score")
    source = score.add_mutually_exclusive_group(required=True)
    source.add_argument("--suite")
    source.add_argument("--probe-jsonl", type=Path)
    score.add_argument("--responses")
    score.add_argument("--baseline", type=Path)
    format_options(score)
