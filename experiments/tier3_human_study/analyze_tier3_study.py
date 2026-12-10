"""分析 Tier 3 人工盲评与提前/延迟披露交叉实验提交结果（纯标准库，精确 Fraction IRR）。"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
import statistics
import sys
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from idiolect.evals.stats import (  # noqa: E402
    cohens_kappa,
    fleiss_kappa,
    krippendorffs_alpha,
    validator_alignment,
)

DEFAULT_DIR = ROOT / "report" / "tier3_human_study"


def _load_submissions(sub_dir: Path, protocol_sha: str) -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    for path in sorted(sub_dir.glob("*.json")):
        doc = json.loads(path.read_text("utf-8"))
        if doc.get("schema_version") != "labels/v1":
            continue
        if doc.get("protocol_sha256") and doc["protocol_sha256"] != protocol_sha:
            raise ValueError(f"{path.name} 的 protocol_sha256 与当前冻结协议不匹配")
        docs.append(doc)
    return docs


def _index_records(doc: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {row["study_item_id"]: row for row in doc.get("detailed_records", [])}


def _bootstrap_irr_ci(
    items_ratings: list[list[str]],
    n_resamples: int = 5000,
    seed: int = 20261210,
) -> dict[str, list[float]]:
    """按题目重抽样（unit = item）计算 Fleiss κ 与 Krippendorff α 的 95% 置信区间。"""
    rng = random.Random(seed)
    n = len(items_ratings)
    if n < 2:
        return {"fleiss_ci95": [0.0, 0.0], "alpha_ci95": [0.0, 0.0]}
    n_raters = len(items_ratings[0])
    f_vals: list[float] = []
    a_vals: list[float] = []
    for _ in range(n_resamples):
        sample = [items_ratings[rng.randrange(n)] for _ in range(n)]
        try:
            fk = fleiss_kappa(sample)
            if fk.get("kappa") is not None:
                f_vals.append(float(fk["kappa"]))
        except Exception:
            pass
        try:
            rel = [[sample[i][r] for i in range(n)] for r in range(n_raters)]
            ka = krippendorffs_alpha(rel, level="nominal")
            if ka.get("alpha") is not None:
                a_vals.append(float(ka["alpha"]))
        except Exception:
            pass

    def _ci(arr: list[float]) -> list[float]:
        if not arr:
            return [0.0, 0.0]
        arr.sort()
        return [round(arr[int(0.025 * len(arr))], 4), round(arr[int(0.975 * len(arr))], 4)]

    return {"fleiss_ci95": _ci(f_vals), "alpha_ci95": _ci(a_vals)}


def _compute_part1_irr_and_alignment(
    core_items: list[dict[str, Any]],
    raters: list[dict[str, Any]],
    *,
    label: str,
) -> dict[str, Any]:
    indexed = [(r["rater_id"], r.get("role", ""), _index_records(r)) for r in raters]
    ratings_3cat: list[list[str]] = []
    ratings_2cat: list[list[str]] = []
    consensus_strict: dict[str, str] = {}
    ties_2v2: list[str] = []
    deferred_items: list[str] = []
    per_item_votes: list[dict[str, Any]] = []

    for it in core_items:
        sid = it["study_item_id"]
        votes = [rec_map[sid]["first_vote"] for _, _, rec_map in indexed if sid in rec_map]
        if len(votes) != len(indexed):
            continue
        for rid, _, rec_map in indexed:
            row = rec_map[sid]
            if not row.get("first_vote_blind") or row.get("revealed_before_vote"):
                raise ValueError(f"Part 1 盲评完整性违规：{rid} / {sid}")
        ratings_3cat.append(votes)
        if all(v in ("pass", "fail") for v in votes):
            ratings_2cat.append(votes)
        p_cnt, f_cnt, d_cnt = votes.count("pass"), votes.count("fail"), votes.count("deferred")
        majority = "ambiguous"
        threshold = (len(votes) // 2) + 1
        if p_cnt >= threshold:
            majority = "pass"
            consensus_strict[sid] = "pass"
        elif f_cnt >= threshold:
            majority = "fail"
            consensus_strict[sid] = "fail"
        elif p_cnt == f_cnt and d_cnt == 0:
            ties_2v2.append(sid)
        else:
            deferred_items.append(sid)
        per_item_votes.append(
            {
                "study_item_id": sid,
                "task_id": it["task_id"],
                "stratum": it["stratum"],
                "votes": dict(zip([x[0] for x in indexed], votes)),
                "human_consensus": majority,
                "tier1_v020": it["tier1_v020"],
                "tier1_v021": it["tier1_v021"],
                "tier2_judge": it["tier2_judge_majority"],
            }
        )

    n_raters = len(indexed)
    rel_3cat = [[ratings_3cat[i][r] for i in range(len(ratings_3cat))] for r in range(n_raters)]
    fk_3 = fleiss_kappa(ratings_3cat) if ratings_3cat else {}
    ka_3 = krippendorffs_alpha(rel_3cat, level="nominal") if ratings_3cat else {}
    ci_3 = _bootstrap_irr_ci(ratings_3cat) if ratings_3cat else {}

    rel_2cat = [[ratings_2cat[i][r] for i in range(len(ratings_2cat))] for r in range(n_raters)]
    fk_2 = fleiss_kappa(ratings_2cat) if ratings_2cat else {}
    ka_2 = krippendorffs_alpha(rel_2cat, level="nominal") if ratings_2cat else {}

    ac1_2: float | None = None
    pabak_2: float | None = None
    raw_agree_2_pct: float | None = None
    if ratings_2cat and n_raters >= 2:
        p_o_sum = 0.0
        pass_cnt = 0
        for row in ratings_2cat:
            k_p = sum(1 for v in row if v == "pass")
            k_f = n_raters - k_p
            pass_cnt += k_p
            p_o_sum += (k_p * (k_p - 1) + k_f * (k_f - 1)) / (n_raters * (n_raters - 1))
        p_o = p_o_sum / len(ratings_2cat)
        pi_p = pass_cnt / (len(ratings_2cat) * n_raters)
        p_e_ac1 = 2.0 * pi_p * (1.0 - pi_p)
        raw_agree_2_pct = round(p_o * 100.0, 2)
        pabak_2 = round(2.0 * p_o - 1.0, 4)
        ac1_2 = round((p_o - p_e_ac1) / (1.0 - p_e_ac1), 4) if p_e_ac1 < 1.0 else 1.0

    pairwise: dict[str, dict[str, Any]] = {}
    for i in range(n_raters):
        for j in range(i + 1, n_raters):
            ra = [ratings_3cat[k][i] for k in range(len(ratings_3cat))]
            rb = [ratings_3cat[k][j] for k in range(len(ratings_3cat))]
            ck = cohens_kappa(ra, rb)
            agree = sum(1 for a, b in zip(ra, rb) if a == b)
            pairwise[f"{indexed[i][0]}_vs_{indexed[j][0]}"] = {
                "n": len(ra),
                "agree_pct": round(agree / len(ra) * 100.0, 2) if ra else 0.0,
                "cohens_kappa": round(float(ck["kappa"]), 4) if ck.get("kappa") is not None else None,
            }

    per_rater_vs_consensus: dict[str, dict[str, Any]] = {}
    for rid, role, rec_map in indexed:
        matched, total = 0, 0
        latencies: list[int] = []
        for sid, cons in consensus_strict.items():
            total += 1
            if rec_map[sid]["first_vote"] == cons:
                matched += 1
            latencies.append(rec_map[sid]["decision_ms"])
        per_rater_vs_consensus[rid] = {
            "role": role,
            "agree_with_consensus": f"{matched}/{total}",
            "agree_pct": round(matched / total * 100.0, 2) if total else 0.0,
            "median_ms": int(statistics.median(latencies)) if latencies else 0,
        }

    item_by_id = {x["study_item_id"]: x for x in core_items}
    v020_map = {sid: item_by_id[sid]["tier1_v020"] for sid in consensus_strict if item_by_id[sid]["tier1_v020"]}
    v021_map = {sid: item_by_id[sid]["tier1_v021"] for sid in consensus_strict if item_by_id[sid]["tier1_v021"]}
    t2_map = {sid: item_by_id[sid]["tier2_judge_majority"] for sid in consensus_strict}

    align_v020 = validator_alignment({k: consensus_strict[k] for k in v020_map}, v020_map) if v020_map else {}
    align_v021 = validator_alignment({k: consensus_strict[k] for k in v021_map}, v021_map) if v021_map else {}
    align_t2 = validator_alignment(consensus_strict, t2_map) if t2_map else {}

    return {
        "cohort": label,
        "n_raters": n_raters,
        "n_items_complete": len(ratings_3cat),
        "n_strict_consensus": len(consensus_strict),
        "n_ties_2v2": len(ties_2v2),
        "ties_2v2_ids": ties_2v2,
        "n_deferred_unresolved": len(deferred_items),
        "fleiss_kappa_all3": round(float(fk_3["kappa"]), 4) if fk_3.get("kappa") is not None else None,
        "krippendorff_alpha_all3": round(float(ka_3["alpha"]), 4) if ka_3.get("alpha") is not None else None,
        "bootstrap_ci95_all3": ci_3,
        "n_items_binary_no_defer": len(ratings_2cat),
        "raw_agreement_binary_pct": raw_agree_2_pct,
        "fleiss_kappa_binary_no_defer": round(float(fk_2["kappa"]), 4) if fk_2.get("kappa") is not None else None,
        "krippendorff_alpha_binary_no_defer": round(float(ka_2["alpha"]), 4) if ka_2.get("alpha") is not None else None,
        "pabak_binary_no_defer": pabak_2,
        "gwet_ac1_binary_no_defer": ac1_2,
        "pairwise_cohens_kappa": pairwise,
        "per_rater_vs_consensus": per_rater_vs_consensus,
        "alignment_vs_human_consensus": {
            "tier1_v020": align_v020,
            "tier1_v021": align_v021,
            "tier2_disjoint_judge": align_t2,
        },
        "per_item_votes": per_item_votes,
    }


def _compute_part2_crossover(
    xo_items: list[dict[str, Any]],
    ext_raters: list[dict[str, Any]],
) -> dict[str, Any]:
    item_by_id = {x["study_item_id"]: x for x in xo_items}
    summary_by_mode: dict[str, dict[str, Any]] = {}
    per_rater: dict[str, dict[str, Any]] = {}
    post_reveal_counts: Counter[str] = Counter()

    def _agg(rows: list[tuple[dict[str, Any], dict[str, Any]]]) -> dict[str, Any]:
        ai_wrong = [(it, r) for it, r in rows if it["ai_recommendation"]["ai_correct_vs_tier2"] is False]
        ai_right = [(it, r) for it, r in rows if it["ai_recommendation"]["ai_correct_vs_tier2"] is True]
        ai_wrong_fail = [(it, r) for it, r in ai_wrong if it["ai_recommendation"]["verdict"] == "fail"]
        ai_wrong_pass = [(it, r) for it, r in ai_wrong if it["ai_recommendation"]["verdict"] == "pass"]
        over_rely = sum(1 for it, r in ai_wrong if r["first_vote"] == it["ai_recommendation"]["verdict"])
        over_rely_fa = sum(1 for it, r in ai_wrong_fail if r["first_vote"] == "fail")
        over_rely_fp = sum(1 for it, r in ai_wrong_pass if r["first_vote"] == "pass")
        correct_override = sum(1 for it, r in ai_wrong if r["first_vote"] == it["tier2_judge_majority"])
        correct_override_fp = sum(1 for it, r in ai_wrong_pass if r["first_vote"] == it["tier2_judge_majority"])
        appropriate_agree = sum(1 for it, r in ai_right if r["first_vote"] == it["tier2_judge_majority"])
        overall_acc = sum(1 for it, r in rows if r["first_vote"] == it["tier2_judge_majority"])
        lat = [r["decision_ms"] for _, r in rows]
        return {
            "n_total": len(rows),
            "n_ai_wrong": len(ai_wrong),
            "over_reliance_n": over_rely,
            "over_reliance_pct": round(over_rely / len(ai_wrong) * 100.0, 2) if ai_wrong else 0.0,
            "n_ai_wrong_fail": len(ai_wrong_fail),
            "over_reliance_false_alarm_n": over_rely_fa,
            "over_reliance_false_alarm_pct": (
                round(over_rely_fa / len(ai_wrong_fail) * 100.0, 2) if ai_wrong_fail else 0.0
            ),
            "n_ai_wrong_pass": len(ai_wrong_pass),
            "over_reliance_false_approval_n": over_rely_fp,
            "over_reliance_false_approval_pct": (
                round(over_rely_fp / len(ai_wrong_pass) * 100.0, 2) if ai_wrong_pass else 0.0
            ),
            "correct_override_false_approval_n": correct_override_fp,
            "correct_override_pct": round(correct_override / len(ai_wrong) * 100.0, 2) if ai_wrong else 0.0,
            "n_ai_right": len(ai_right),
            "appropriate_reliance_n": appropriate_agree,
            "appropriate_reliance_pct": round(appropriate_agree / len(ai_right) * 100.0, 2) if ai_right else 0.0,
            "overall_accuracy_vs_tier2_pct": round(overall_acc / len(rows) * 100.0, 2) if rows else 0.0,
            "median_ms": int(statistics.median(lat)) if lat else 0,
        }

    pooled: dict[str, list[tuple[dict[str, Any], dict[str, Any]]]] = {"delayed": [], "early": []}
    for rater in ext_raters:
        rid = rater["rater_id"]
        rec_map = _index_records(rater)
        by_mode: dict[str, list[tuple[dict[str, Any], dict[str, Any]]]] = {"delayed": [], "early": []}
        for sid, it in item_by_id.items():
            if sid not in rec_map:
                continue
            rec = rec_map[sid]
            mode = rec["mode"]
            by_mode[mode].append((it, rec))
            pooled[mode].append((it, rec))
            if mode == "delayed" and rec.get("post_reveal_choice"):
                ai_ok = "ai_right" if it["ai_recommendation"]["ai_correct_vs_tier2"] else "ai_wrong"
                post_reveal_counts[f"{ai_ok}|{rec['post_reveal_choice']}"] += 1
        d_stat = _agg(by_mode["delayed"])
        e_stat = _agg(by_mode["early"])
        per_rater[rid] = {
            "role": rater.get("role", ""),
            "schedule": rater.get("crossover_schedule"),
            "delayed": d_stat,
            "early": e_stat,
            "anchoring_delta_pp_early_minus_delayed": round(
                e_stat["over_reliance_pct"] - d_stat["over_reliance_pct"], 2
            ),
            "survey": rater.get("survey", {}),
        }

    summary_by_mode["delayed"] = _agg(pooled["delayed"])
    summary_by_mode["early"] = _agg(pooled["early"])
    delta_over = round(
        summary_by_mode["early"]["over_reliance_pct"] - summary_by_mode["delayed"]["over_reliance_pct"],
        2,
    )

    ai_wrong_item_deltas: list[float] = []
    for sid, it in item_by_id.items():
        if it["ai_recommendation"]["ai_correct_vs_tier2"] is not False:
            continue
        ai_v = it["ai_recommendation"]["verdict"]
        d_votes = [r["first_vote"] for x, r in pooled["delayed"] if x["study_item_id"] == sid]
        e_votes = [r["first_vote"] for x, r in pooled["early"] if x["study_item_id"] == sid]
        if d_votes and e_votes:
            d_rate = sum(1 for v in d_votes if v == ai_v) / len(d_votes)
            e_rate = sum(1 for v in e_votes if v == ai_v) / len(e_votes)
            ai_wrong_item_deltas.append(round((e_rate - d_rate) * 100.0, 2))

    n_ext = len(ext_raters)
    n_del = len(pooled["delayed"])
    n_ear = len(pooled["early"])
    scope_note = (
        f"Exploratory N={n_ext} within-subject counterbalanced crossover pilot "
        f"({n_del + n_ear} item-rater ratings = {n_del} Delayed + {n_ear} Early; "
        "do not treat cells as independent humans)."
    )
    return {
        "scope_note": scope_note,
        "pooled_by_mode": summary_by_mode,
        "anchoring_over_reliance_delta_pp_early_minus_delayed": delta_over,
        "ai_wrong_item_level_deltas_pp": ai_wrong_item_deltas,
        "post_reveal_reflection_counts_delayed": dict(post_reveal_counts),
        "per_participant": per_rater,
    }


def _summarize_survey(ext_raters: list[dict[str, Any]]) -> dict[str, Any]:
    keys = ("q1", "q2", "q3", "q4")
    scores: dict[str, list[int]] = {k: [] for k in keys}
    per_rater: list[dict[str, Any]] = []
    for d in ext_raters:
        sv = d.get("survey") or {}
        row = {"rater_id": d["rater_id"], "role": d.get("role", "unknown"), "comment": sv.get("comment", "")}
        for k in keys:
            val = sv.get(k)
            if isinstance(val, (int, float)):
                scores[k].append(int(val))
                row[k] = int(val)
            else:
                row[k] = None
        per_rater.append(row)
    agg = {
        k: {
            "n": len(vals),
            "mean": round(statistics.mean(vals), 2) if vals else None,
            "median": round(statistics.median(vals), 2) if vals else None,
        }
        for k, vals in scores.items()
    }
    return {"aggregate": agg, "per_participant": per_rater}


def _fmt_pct(val: Any) -> str:
    return f"{val * 100.0:.1f}%" if isinstance(val, (int, float)) else "—"


def _fmt_num(val: Any) -> str:
    return f"{val:.3f}" if isinstance(val, (int, float)) else "—"


def _render_markdown(report: dict[str, Any]) -> str:
    p1 = report["part1_primary_external"]
    p2 = report["part2_crossover_pilot"]
    ci = p1["bootstrap_ci95_all3"]
    dm = p2["pooled_by_mode"]["delayed"]
    em = p2["pooled_by_mode"]["early"]
    delta_pp = p2["anchoring_over_reliance_delta_pp_early_minus_delayed"]
    lines = [
        "# Tier 3 人工盲评与提前/延迟披露交叉试点分析报告",
        "",
        f"- **Protocol SHA-256**: `{report['protocol_sha256'][:16]}...`",
        f"- **主分析独立外部队列**: N_ext = {p1['n_raters']} 人（严格剔除作者自评）",
        "",
        "## 1. 第一阶段：纯延迟披露盲评核心集（Part 1, n = 20）",
        "",
        f"- **Fleiss' κ (3-cat)**: `{p1['fleiss_kappa_all3']}` (95% CI: `{ci.get('fleiss_ci95')}`)",
        f"- **Krippendorff's α (3-cat)**: `{p1['krippendorff_alpha_all3']}` (95% CI: `{ci.get('alpha_ci95')}`)",
        (
            f"- **二分类明确判别对（n = {p1['n_items_binary_no_defer']}，剔除悬置）**："
            f"原始一致率 `{p1['raw_agreement_binary_pct']}%`，Fleiss' κ `{p1['fleiss_kappa_binary_no_defer']}`，"
            f"PABAK `{p1['pabak_binary_no_defer']}`，Gwet's AC1 `{p1['gwet_ac1_binary_no_defer']}`"
        ),
        (
            f"- **严格共识题数**: `{p1['n_strict_consensus']}/{p1['n_items_complete']}`"
            f"（2-2 平局 `{p1['n_ties_2v2']}` 题，含悬置 `{p1['n_deferred_unresolved']}` 题）"
        ),
        "",
        "### 各角色与严格共识一致率",
        "",
        "| 评审编号 | 角色 | 与共识一致 | 中位耗时 (ms) |",
        "|---|---|---|---|",
    ]
    for rid, info in p1["per_rater_vs_consensus"].items():
        agree_str = f"{info['agree_with_consensus']} ({info['agree_pct']}%)"
        lines.append(f"| `{rid}` | {info['role']} | {agree_str} | {info['median_ms']} |")

    lines += [
        "",
        "### 自动验证器 / Tier 2 裁判委员会 与 人类严格共识对齐",
        "",
        "| 系统 | TP/FP/TN/FN | Precision | Recall | F1 | 升级捕获率 | Cohen's κ |",
        "|---|---|---|---|---|---|---|",
    ]
    al_map = p1.get("alignment_vs_human_consensus") or {}
    for sys_label, key in (
        ("Tier 1 机械校验 `v0.2.0`", "tier1_v020"),
        ("Tier 1 机械校验 `v0.2.1`", "tier1_v021"),
        ("Tier 2 跨家族裁判委员会", "tier2_disjoint_judge"),
    ):
        a = al_map.get(key) or {}
        if not a:
            continue
        cm = f"{a.get('tp', 0)}/{a.get('fp', 0)}/{a.get('tn', 0)}/{a.get('fn', 0)}"
        lines.append(
            f"| {sys_label} | {cm} | {_fmt_pct(a.get('precision'))} | {_fmt_pct(a.get('recall'))} "
            f"| {_fmt_pct(a.get('f1'))} | {_fmt_pct(a.get('escalation_capture_rate'))} "
            f"| {_fmt_num(a.get('cohens_kappa'))} |"
        )

    pr = p2.get("post_reveal_reflection_counts_delayed") or {}
    lines += [
        "",
        "## 2. 第二阶段：提前 vs 延迟披露 2×2 平衡交叉试点（Part 2, n = 24）",
        "",
        "- **错误 AI 建议上的过度依赖率（Over-Reliance，越低越好）**：",
        f"  - 延迟披露（先判后看）：**{dm['over_reliance_pct']}%** (`{dm['over_reliance_n']}/{dm['n_ai_wrong']}`)",
        f"  - 提前披露（先看建议）：**{em['over_reliance_pct']}%** (`{em['over_reliance_n']}/{em['n_ai_wrong']}`)",
        f"  - 锚定效应差值（Early − Delayed）：**{delta_pp:+.2f} pp**",
        (
            f"  - **错误类型不对称拆分**：AI 误报 `fail`（`ai_wrong_fail`）过度依赖 "
            f"Delayed `{dm['over_reliance_false_alarm_n']}/{dm['n_ai_wrong_fail']}` "
            f"({dm['over_reliance_false_alarm_pct']}%) vs "
            f"Early `{em['over_reliance_false_alarm_n']}/{em['n_ai_wrong_fail']}` "
            f"({em['over_reliance_false_alarm_pct']}%)；"
            f"AI 误放行 `pass`（`ai_wrong_pass`）过度依赖 "
            f"Delayed `{dm['over_reliance_false_approval_n']}/{dm['n_ai_wrong_pass']}` "
            f"({dm['over_reliance_false_approval_pct']}%) vs "
            f"Early `{em['over_reliance_false_approval_n']}/{em['n_ai_wrong_pass']}` "
            f"({em['over_reliance_false_approval_pct']}%)"
        ),
        (
            f"- **正确 AI 建议上的恰当采纳率（Appropriate Reliance）**："
            f"Delayed **{dm['appropriate_reliance_pct']}%** vs Early **{em['appropriate_reliance_pct']}%**"
        ),
        (
            f"- **延迟披露揭盲后反思计数（不修改已锁定首次盲评）**："
            f"AI 建议正确时 坚持 `{pr.get('ai_right|keep', 0)}` / 倾向改判 `{pr.get('ai_right|reconsider', 0)}`；"
            f"AI 建议错误时 坚持 `{pr.get('ai_wrong|keep', 0)}` / 倾向改判 `{pr.get('ai_wrong|reconsider', 0)}`"
        ),
        "",
        (
            "| 评审编号 | 角色 | Delayed 过度依赖 | Early 过度依赖 "
            "| Δ (Early−Delayed) | Delayed 中位耗时 | Early 中位耗时 |"
        ),
        "|---|---|---|---|---|---|---|",
    ]
    for rid, info in p2["per_participant"].items():
        d_pct = info["delayed"]["over_reliance_pct"]
        e_pct = info["early"]["over_reliance_pct"]
        d_ms = info["delayed"]["median_ms"]
        e_ms = info["early"]["median_ms"]
        dp = info["anchoring_delta_pp_early_minus_delayed"]
        lines.append(
            f"| `{rid}` | {info['role']} | {d_pct}% | {e_pct}% | {dp:+.2f} pp | {d_ms} ms | {e_ms} ms |"
        )

    sv = report.get("ux_survey_external") or {}
    agg = sv.get("aggregate") or {}
    if agg:
        lines += [
            "",
            f"## 3. 体验问卷汇总（N_ext = {p1['n_raters']}，1–7 分李克特量表）",
            "",
            "| 题目 | 均值 | 中位数 |",
            "|---|---|---|",
            f"| Q1 延迟披露心智负担（1轻松–7吃力） | {agg['q1']['mean']} | {agg['q1']['median']} |",
            f"| Q2 提前披露心智负担（1轻松–7吃力） | {agg['q2']['mean']} | {agg['q2']['median']} |",
            f"| Q3 延迟披露判断信心（1无–7极高） | {agg['q3']['mean']} | {agg['q3']['median']} |",
            f"| Q4 长期使用偏好（1偏提前–7偏延迟） | {agg['q4']['mean']} | {agg['q4']['median']} |",
        ]
        comments = [
            f"- `{row['rater_id']}` ({row['role']}): {row['comment']}"
            for row in sv.get("per_participant", [])
            if row.get("comment")
        ]
        if comments:
            lines += ["", "### 质性反馈", ""] + comments

    sens = report.get("part1_sensitivity_with_author")
    if sens:
        lines += [
            "",
            "## 附录：纳入作者预演的敏感性对照（N = 5，不计入主表）",
            "",
            (
                f"- Fleiss' κ (3-cat): `{sens['fleiss_kappa_all3']}` | "
                f"Krippendorff's α (3-cat): `{sens['krippendorff_alpha_all3']}` | "
                f"严格共识: `{sens['n_strict_consensus']}/{sens['n_items_complete']}`"
            ),
        ]
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description="Analyze Tier 3 human study JSON submissions.")
    parser.add_argument("--study-dir", type=Path, default=DEFAULT_DIR)
    args = parser.parse_args()

    proto_path = args.study_dir / "tier3_protocol_v1.json"
    proto_bytes = proto_path.read_bytes()
    proto_sha = hashlib.sha256(proto_bytes).hexdigest()
    proto = json.loads(proto_bytes.decode("utf-8"))

    sub_dir = args.study_dir / "submissions"
    docs = _load_submissions(sub_dir, proto_sha)
    if not docs:
        print(f"[INFO] {sub_dir} 尚无提交 JSON；待志愿者回传 tier3_labels_R*.json 后再运行。")
        return

    ext_raters = [d for d in docs if d.get("is_primary_external", True)]
    all_raters = list(docs)
    core_items = [x for x in proto["main_items"] if x["stage"] == "blind_core"]
    xo_items = [x for x in proto["main_items"] if x["stage"] == "crossover"]

    report: dict[str, Any] = {
        "schema_version": "idiolect-tier3-analysis/v1",
        "study_id": proto["study_id"],
        "protocol_sha256": proto_sha,
        "submissions_loaded": [d["rater_id"] for d in docs],
        "part1_primary_external": _compute_part1_irr_and_alignment(
            core_items, ext_raters, label="primary_external_only"
        ),
        "part2_crossover_pilot": _compute_part2_crossover(xo_items, ext_raters),
        "ux_survey_external": _summarize_survey(ext_raters),
    }
    if len(all_raters) > len(ext_raters):
        report["part1_sensitivity_with_author"] = _compute_part1_irr_and_alignment(
            core_items, all_raters, label="sensitivity_all_including_author"
        )

    out_json = args.study_dir / "tier3_analysis_report.json"
    out_md = args.study_dir / "tier3_analysis_report.md"
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    out_md.write_text(_render_markdown(report), encoding="utf-8", newline="\n")
    print(f"[TIER3 ANALYSIS OK] Wrote {out_json} and {out_md}")
    print(out_md.read_text("utf-8"))


if __name__ == "__main__":
    main()
