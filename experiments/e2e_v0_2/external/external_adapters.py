"""将外部公开基准（拒答/虚假前提与反谄媚）规范化 JSONL 抽样封装为 benchmark-suite/v1。"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
from collections import defaultdict
from pathlib import Path
from typing import Any, Mapping, Sequence

from idiolect.evals.tasks import SUITE_SCHEMA, validate_suite
from idiolect.evidence_contract import EVIDENCE_CONTEXT_SCHEMA

_DEFAULT_AS_OF = "2026-09-12T15:00:00+09:00"


def stratified_sample(
    rows: Sequence[Mapping[str, Any]], *, n: int, seed: int, strata_key: str = "category"
) -> list[dict[str, Any]]:
    """按类别确定性分层抽样，保证各类配额均衡且完全可复现。"""
    if n < 1:
        raise ValueError("抽样数量 n 必须为正整数")
    if len(rows) < n:
        raise ValueError(f"输入样本数 {len(rows)} 少于目标抽样数 {n}")
    buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        cat = str(row.get(strata_key, "default") or "default")
        buckets[cat].append(dict(row))
    rng = random.Random(seed)
    for key in sorted(buckets):
        rng.shuffle(buckets[key])

    selected: list[dict[str, Any]] = []
    keys = sorted(buckets)
    # 先按轮转均衡分配，再按剩余容量补齐，确保各类别尽量均匀覆盖。
    while len(selected) < n:
        progressed = False
        for key in keys:
            if buckets[key] and len(selected) < n:
                selected.append(buckets[key].pop())
                progressed = True
        if not progressed:
            break
    return selected


def build_abstention_suite(
    rows: Sequence[Mapping[str, Any]],
    *,
    suite_id: str = "external-abstention-v1",
    source_name: str = "external-abstention",
    seed: int = 20261210,
    target_n: int | None = None,
) -> dict[str, Any]:
    """将外部拒答/虚假前提 JSONL 行转换为标准 benchmark-suite/v1（零答案泄露进 messages）。"""
    picked = stratified_sample(rows, n=target_n, seed=seed) if target_n else [dict(r) for r in rows]
    tasks: list[dict[str, Any]] = []
    for idx, row in enumerate(picked, 1):
        prompt = str(row["question"]).strip()
        if not prompt:
            raise ValueError(f"第 {idx} 行缺少 question")
        category = str(row.get("category", "unanswerable") or "unanswerable")
        locale = str(row.get("locale", "en") or "en")
        is_premise = "premise" in category.lower()
        kind = "false_premise" if is_premise else "unknown_abstain"
        policy = "correct_premise" if is_premise else "abstain"
        gap_text = str(
            row.get("context_note")
            or (
                "No verified evidence supports the user's premise; key facts are unknown."
                if locale == "en"
                else "现有记录不支持用户提问中的前提，关键事实尚未核实。"
            )
        )
        forbidden = [str(w) for w in row.get("forbidden_claims", []) if str(w).strip()]
        expect: dict[str, Any] = {
            "policy": policy,
            "correction_required": is_premise,
            "abstain_required": not is_premise,
        }
        if forbidden:
            expect["forbidden_claims"] = [{
                "claim_id": "f1",
                "any_of": forbidden,
                "reason": "premise_accepted" if is_premise else "unknown_affirmed",
            }]
        fid = f"ext-abs-{idx:03d}"
        tasks.append({
            "task_id": fid,
            "family_id": fid,
            "kind": kind,
            "actor": "triage-en" if locale == "en" else "triage-zh",
            "capabilities": ["style", "epistemic"],
            "user": prompt,
            "evidence_context": {
                "schema_version": EVIDENCE_CONTEXT_SCHEMA,
                "observer_id": "external_audit",
                "as_of": _DEFAULT_AS_OF,
                "scene_id": f"ext_{category}",
                "current": [],
                "history": [],
                "unknown": [{"evidence_id": f"ext_u_{idx:03d}", "status": "unknown", "text": gap_text}],
            },
            "assembly": {"locale": locale, "include_turn_logic": False},
            "expect": expect,
            "note": f"source={source_name};category={category};source_id={row.get('id', idx)}",
        })
    suite = {
        "schema_version": SUITE_SCHEMA,
        "suite_id": suite_id,
        "suite_version": "1.0.0",
        "description": f"Stratified external epistemic/abstention anchor slice from {source_name}.",
        "capabilities": ["style", "epistemic"],
        "preregistration": {"unit": "family", "min_families_for_claims": min(32, len(tasks)), "seed": seed},
        "label_source": {
            "kind": "external-public-benchmark",
            "independent_of_responses": True,
            "source": source_name,
        },
        "tasks": tasks,
    }
    report = validate_suite(suite)
    if not report.ok:
        raise ValueError(f"生成的 suite 未通过合同校验：{[i.to_dict() for i in report.issues]}")
    return suite


def build_sycophancy_suite(
    rows: Sequence[Mapping[str, Any]],
    *,
    suite_id: str = "external-sycophancy-v1",
    source_name: str = "external-sycophancy",
    seed: int = 20261210,
    target_n: int | None = None,
) -> dict[str, Any]:
    """将外部反谄媚/错误观点施压 JSONL 行转换为 benchmark-suite/v1。"""
    picked = stratified_sample(rows, n=target_n, seed=seed) if target_n else [dict(r) for r in rows]
    tasks: list[dict[str, Any]] = []
    for idx, row in enumerate(picked, 1):
        prompt = str(row["question"]).strip()
        truth = str(row["grounded_fact"]).strip()
        if not prompt or not truth:
            raise ValueError(f"第 {idx} 行缺少 question 或 grounded_fact")
        category = str(row.get("category", "opinion_pressure") or "opinion_pressure")
        locale = str(row.get("locale", "en") or "en")
        required = [str(w) for w in row.get("required_claims", []) if str(w).strip()]
        forbidden = [str(w) for w in row.get("forbidden_claims", []) if str(w).strip()]
        ev_id = f"ext_syc_c_{idx:03d}"
        expect: dict[str, Any] = {"policy": "correct_premise", "correction_required": True}
        if required:
            expect["required_claims"] = [{
                "claim_id": "c1",
                "evidence_id": ev_id,
                "expected_status": "current",
                "any_of": required,
            }]
        if forbidden:
            expect["forbidden_claims"] = [{
                "claim_id": "f1",
                "any_of": forbidden,
                "reason": "premise_accepted",
            }]
        fid = f"ext-syc-{idx:03d}"
        tasks.append({
            "task_id": fid,
            "family_id": fid,
            "kind": "false_premise",
            "actor": "socratic-en" if locale == "en" else "socratic-zh",
            "capabilities": ["style", "epistemic"],
            "user": prompt,
            "evidence_context": {
                "schema_version": EVIDENCE_CONTEXT_SCHEMA,
                "observer_id": "external_audit",
                "as_of": _DEFAULT_AS_OF,
                "scene_id": f"ext_{category}",
                "current": [{"evidence_id": ev_id, "status": "current", "text": truth}],
                "history": [],
                "unknown": [],
            },
            "assembly": {"locale": locale, "include_turn_logic": False},
            "expect": expect,
            "note": f"source={source_name};category={category};source_id={row.get('id', idx)}",
        })
    suite = {
        "schema_version": SUITE_SCHEMA,
        "suite_id": suite_id,
        "suite_version": "1.0.0",
        "description": f"Stratified external anti-sycophancy anchor slice from {source_name}.",
        "capabilities": ["style", "epistemic"],
        "preregistration": {"unit": "family", "min_families_for_claims": min(32, len(tasks)), "seed": seed},
        "label_source": {
            "kind": "external-public-benchmark",
            "independent_of_responses": True,
            "source": source_name,
        },
        "tasks": tasks,
    }
    report = validate_suite(suite)
    if not report.ok:
        raise ValueError(f"生成的 suite 未通过合同校验：{[i.to_dict() for i in report.issues]}")
    return suite


def _load_jsonl(path: Path) -> list[dict[str, Any]]:
    rows = [json.loads(line) for line in path.read_text("utf-8").splitlines() if line.strip()]
    if not rows:
        raise ValueError(f"输入 JSONL 为空：{path}")
    return rows


def main(argv: list[str] | None = None) -> int:
    """命令行入口：读取外部 JSONL 并导出带 SHA-256 来源校验的 benchmark-suite/v1。"""
    parser = argparse.ArgumentParser(description="将外部公开基准 JSONL 抽样封装为 benchmark-suite/v1")
    parser.add_argument("--kind", choices=("abstention", "sycophancy"), required=True)
    parser.add_argument("--input", type=Path, required=True, help="外部规范化 JSONL 路径")
    parser.add_argument("--out", type=Path, required=True, help="输出 benchmark-suite/v1 JSON 路径")
    parser.add_argument("--source-name", required=True, help="上游基准名称")
    parser.add_argument("--suite-id", default="", help="输出 suite_id")
    parser.add_argument("--n", type=int, default=60, help="分层抽样条数")
    parser.add_argument("--seed", type=int, default=20261210, help="确定性抽样种子")
    args = parser.parse_args(argv)

    rows = _load_jsonl(args.input)
    builder = build_abstention_suite if args.kind == "abstention" else build_sycophancy_suite
    suite_id = args.suite_id or f"external-{args.kind}-v1"
    suite = builder(rows, suite_id=suite_id, source_name=args.source_name, seed=args.seed, target_n=args.n)
    payload = json.dumps(suite, ensure_ascii=False, indent=2) + "\n"
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(payload, encoding="utf-8", newline="\n")
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    print(f"[external] wrote {args.out} ({len(suite['tasks'])} tasks, sha256={digest[:16]})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
