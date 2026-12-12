"""Post-hoc ContextCompile-32 budget ablation. Offline only, with optional local replay."""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from contextlib import contextmanager
from dataclasses import replace
from itertools import product
from pathlib import Path
from typing import Any, Iterator

from idiolect.evals.pipeline import assemble_task, eval_now, messages_sha256
from idiolect.evals.style_axis import clean_view, score_style
from idiolect.evals.tasks import GroundingTask, parse_suite
from idiolect.evals.verdict import worst_status
from idiolect.evidence_contract import parse_evidence_context
from idiolect.packs import DeclarativePack, active_packs_context
from idiolect.paths import file_sha256, repo_root, report_dir
from idiolect.workspace import ContextBlock

from .arms import render_flat_equal_info_notes
from .v3_arms import compile_v3_dual_arm

ROOT = repo_root() / "experiments" / "e2e_v0_2"
PACKS = tuple(ROOT / "packs" / key / "pack.json" for key in ("socratic_tutor_confirm", "clinical_triage_confirm"))
SUITE = ROOT / "suites" / "context-compile-stress.v1.json"
HISTORICAL = ("P_strong", "E1V1", "E0V1")
FOLLOW_UP = ("Flat-Pinned", "Strict-E1V1")
FACTORIAL = ("Flat-Unpinned", "Flat-Pinned", "Structured-Unpinned", "Strict-E1V1")
SCALES = (100, 105, 110, 125, 150)
REGIMES = ("pin", "fat", "mid", "sup")


@contextmanager
def budget_tasks() -> Iterator[tuple[GroundingTask, ...]]:
    """Load the exact public suite and keep both reference packs scoped to this experiment."""
    packs = [DeclarativePack(p) for p in PACKS]
    with active_packs_context(packs):
        tasks = parse_suite(json.loads(SUITE.read_text(encoding="utf-8"))).tasks
        if Counter(t.task_id.split("-")[1] for t in tasks) != {k: 8 for k in REGIMES}:
            raise ValueError("Expected eight tasks per ContextCompile-32 regime")
        yield tasks


def compile_arm(task: GroundingTask, arm: str, *, scale: int = 100) -> dict[str, Any]:
    """Return a candidate at floor(scale * nominal / 100). Blocked arms expose no outbound payload."""
    if type(scale) is not int or scale < 1:
        raise ValueError("Budget percentage must be a positive integer")
    if not task.is_character():
        raise ValueError(f"Load the confirmation packs with budget_tasks() before compiling {task.task_id}")
    nominal = task.assembly["max_chars"]
    cap = nominal * scale // 100
    if cap < 0 or (nominal and not cap):
        raise ValueError("A finite cap must remain positive")
    task = replace(task, assembly={**task.assembly, "max_chars": cap})
    context = parse_evidence_context(task.evidence_context)
    if arm in HISTORICAL:
        result = compile_v3_dual_arm(task, arm)
        candidate, trimmed = result["messages"], result["trimmed"]
    elif arm in FACTORIAL:
        # Respect the original non-pinned treatment of the unknown-only abstention tasks.
        pinned = arm in FOLLOW_UP and task.assembly["evidence_pinned"]
        task = replace(task, assembly={**task.assembly, "evidence_pinned": pinned})
        flat = arm.startswith("Flat-")
        if flat:
            text = render_flat_equal_info_notes(context, task.assembly["locale"])
            block = ContextBlock("on_demand_evidence", text, pinned=pinned)
            task = replace(task, blocks=(*task.blocks, block))
        candidate, trace = assemble_task(task, context, now=eval_now(), include_evidence=not flat)
        trimmed = trace["trimmed"]
    else:
        raise ValueError(f"Unknown arm: {arm}")

    system = [m["content"] for m in candidate if m["role"] == "system"]
    size = sum(map(len, system))
    over = max(0, size - cap) if cap else 0
    blocked = arm in FACTORIAL and over > 0
    # Literal evidence visibility is a compilation property, independent of any model or judge.
    visible = sum(any(item.text in msg for msg in system) for item in context.current)
    return {
        "task_id": task.task_id, "arm": arm, "max_chars": cap, "system_chars": size,
        "over_by": over, "trimmed": trimmed, "status": "blocked" if blocked else "ready",
        "current_records": len(context.current), "current_visible": 0 if blocked else visible,
        "messages": [] if blocked else candidate,
        "messages_sha256": None if blocked else messages_sha256(candidate),
    }


def compile_panel(task: GroundingTask, *, scale: int = 100) -> dict[str, dict[str, Any]]:
    """The five study arms. Reuse only a byte-equal original message list on the same task and model."""
    original = {arm: compile_arm(task, arm) for arm in HISTORICAL}
    panel = original.copy() if scale == 100 else {a: compile_arm(task, a, scale=scale) for a in HISTORICAL}
    panel.update({arm: compile_arm(task, arm, scale=scale) for arm in FOLLOW_UP})
    for item in panel.values():
        # The old mid-regime E0V1 cells had no allocations. E1V1 takes precedence over E0V1.
        item["reuse_arm"] = next(
            (arm for arm, old in original.items() if item["messages"] == old["messages"]), None
        )
    return panel


def _summary(rows: list[dict]) -> dict[str, int]:
    current = [r for r in rows if r["current_records"]]
    return {
        "tasks": len(rows),
        "blocked": sum(r["status"] == "blocked" for r in rows),
        "over_budget": sum(r["over_by"] > 0 for r in rows),
        "with_current_records": len(current),
        "current_intact": sum(r["current_records"] == r["current_visible"] for r in current),
        "current_intact_within_cap": sum(
            not r["over_by"] and r["current_records"] == r["current_visible"] for r in current
        ),
        "matches": sum(r["reuse_arm"] is not None for r in rows),
        "pending": sum(not r["reuse_arm"] and r["status"] == "ready" for r in rows),
    }


def _style(task: GroundingTask, reply: str) -> bool:
    clean, _, info = clean_view(reply, task.actor)
    return worst_status(c.status for c in score_style(task, {}, clean, info)) == "pass"


def _possible_majorities(ballots: dict[str, set[str]]) -> set[str]:
    """Bound majority outcomes across every possible choice of repeated judge records."""
    if not ballots.get("j1") or not ballots.get("j2"):
        raise ValueError("Missing primary verdict")
    outcomes = set()
    for a, b in product(ballots["j1"], ballots["j2"]):
        if a == b:
            outcomes.add(a)
        elif ballots.get("tie"):
            outcomes.update(ballots["tie"])
        else:
            raise ValueError("Missing tie-break verdict")
    return outcomes


def _history(folder: Path, tasks: tuple[GroundingTask, ...], panels: dict) -> dict:
    """Bind each historical request to an exact prompt. Original judges lack response hashes."""
    task_map = {t.task_id: t for t in tasks}
    allocation = folder / "allocations_v3.json"
    attempts = folder / "attempts_v3.jsonl"
    votes = folder / "judge_committee_v3.jsonl"
    source = "v3_context_compile"
    recorded = {}
    models = set()
    for row in json.loads(allocation.read_text(encoding="utf-8-sig")):
        if row["track"] != source:
            continue
        tid, arm, model = row["task_id"], row["arm"], row["model_key"]
        aid = row["allocation_id"]
        if aid != f"{source}|context-compile-stress|{tid}|{arm}|{model}" or aid in recorded:
            raise ValueError(f"Invalid or duplicate allocation: {aid}")
        comp = panels[tid][arm]
        if (comp["reuse_arm"] != arm or comp["messages_sha256"] != row["messages_sha256"]
                or row["prompt_chars"] != sum(len(m["content"]) for m in comp["messages"])):
            raise ValueError(f"Original prompt mismatch: {aid}")
        recorded[aid] = (tid, arm, model)
        models.add(model)
    expected = {(tid, r["reuse_arm"], m) for tid, p in panels.items() for m in models
                for r in p.values() if r["reuse_arm"]}
    if len(models) != 6 or set(recorded.values()) != expected:
        raise ValueError("Incomplete ContextCompile-32 allocation grid")

    def records(path, field):
        with path.open(encoding="utf-8-sig") as fh:
            for line in fh:
                if not line.strip():
                    continue
                row = json.loads(line)
                if row[field] != source:
                    continue
                aid = row["allocation_id"]
                if recorded.get(aid) != (row["task_id"], row["arm"], row["model_key"]):
                    raise ValueError(f"Unbound input row: {aid}")
                yield aid, row

    flags = defaultdict(set)
    total = usable = 0
    for aid, row in records(attempts, "track"):
        total += 1
        tid, arm, _ = recorded[aid]
        if row["messages_sha256"] != panels[tid][arm]["messages_sha256"]:
            raise ValueError(f"Attempt prompt mismatch: {aid}")
        if row["usable"] is True:
            if (row.get("error") or row.get("finish_reason") == "length"
                    or not isinstance(row.get("reply_clean"), str) or not row["reply_clean"].strip()):
                raise ValueError(f"Bad usable reply: {aid}")
            flags[aid].add(_style(task_map[tid], row["reply_clean"]))
            usable += 1

    choices = defaultdict(lambda: defaultdict(set))
    for aid, row in records(votes, "judge_group"):
        role = row["judge_role"]
        if role not in ("j1", "j2", "tie") or row["verdict"] not in ("pass", "fail") or row.get("error"):
            raise ValueError(f"Unusable judge row: {aid}")
        choices[aid][role].add(row["verdict"])

    by_key = {}
    for aid, key in recorded.items():
        if not flags[aid]:
            raise ValueError(f"Missing usable response: {aid}")
        possible = _possible_majorities(choices[aid])
        by_key[key] = {ok and v == "pass" for ok, v in product(flags[aid], possible)}

    summary = {}
    for arm in (*HISTORICAL, *FOLLOW_UP):
        summary[arm] = {}
        for regime in (*REGIMES, "all"):
            counts = Counter(allocated=0, blocked=0, pending=0, replayed=0, pass_min=0, pass_max=0)
            for tid, panel in panels.items():
                if regime != "all" and tid.split("-")[1] != regime:
                    continue
                candidate = panel[arm]
                counts["allocated"] += len(models)
                if candidate["status"] == "blocked":
                    counts["blocked"] += len(models)
                elif not candidate["reuse_arm"]:
                    counts["pending"] += len(models)
                else:
                    for model in models:
                        possible = by_key[tid, candidate["reuse_arm"], model]
                        counts["replayed"] += 1
                        counts["pass_min"] += min(possible)
                        counts["pass_max"] += max(possible)
            summary[arm][regime] = dict(counts)
    return {
        "input_lf_sha256": {p.name: file_sha256(p) for p in (allocation, attempts, votes)},
        "models": sorted(models), "attempts": total, "usable_attempts": usable,
        "matched_allocations": len(recorded),
        "ambiguous_style": sum(len(v) > 1 for v in flags.values()),
        "conflicting_judge_slots": sum(len(v) > 1 for roles in choices.values() for v in roles.values()),
        "ambiguous_joint": sum(len(v) > 1 for v in by_key.values()),
        "judge_reply_binding": "allocation_id_only",
        "by_arm": summary,
    }


def nominal_tail(tasks: list[GroundingTask]) -> dict:
    """Compare the old headroom rule and direct truncation of the same unabridged monolith."""
    result = {}
    for task in tasks:
        cap = task.assembly["max_chars"]
        original = compile_arm(task, "P_strong")
        uncapped = replace(task, assembly={**task.assembly, "max_chars": 0})
        full = compile_arm(uncapped, "P_strong")["messages"][0]["content"]
        current = parse_evidence_context(task.evidence_context).current
        if not cap or not current or not all(record.text in full for record in current):
            raise ValueError("Expected a finite pressure task and complete unabridged text")
        result[task.task_id] = {
            "nominal": cap, "full": len(full), "historical": original["system_chars"],
            "historical_intact": original["current_visible"] == len(current),
            "direct_intact": all(record.text in full[:cap] for record in current),
        }
    return result


def audit(history: Path | None = None) -> dict:
    """Compile public tasks; read private historical files only on explicit opt-in."""
    with budget_tasks() as tasks:
        panels = {t.task_id: compile_panel(t) for t in tasks}
        regimes = {k: [t for t in tasks if t.task_id.split("-")[1] == k] for k in REGIMES}
        pressure = regimes["pin"] + regimes["fat"]
        if any(not t.assembly["max_chars"] or not t.assembly["evidence_pinned"] for t in pressure):
            raise ValueError("Pressure tasks require a finite budget and pinned treatment")
        sweep = {}
        for scale in SCALES:
            sweep[scale] = {}
            for arm in FACTORIAL:
                cells = []
                for t in pressure:
                    row = compile_arm(t, arm, scale=scale)
                    if not row["current_records"]:
                        raise ValueError("Pressure task without current evidence")
                    original = panels[t.task_id]
                    row["reuse_arm"] = next((a for a in HISTORICAL if row["messages"] == original[a]["messages"]), None)
                    cells.append(row)
                sweep[scale][arm] = _summary(cells)
        result = {
            "schema_version": "context-compile-budget-audit/v1",
            "suite_lf_sha256": file_sha256(SUITE), "analysis": "post_hoc", "model_calls": 0,
            "packs": {p.parent.name: file_sha256(p) for p in PACKS},
            "regimes": {name: {a: _summary([panels[t.task_id][a] for t in group])
                               for a in (*HISTORICAL, *FOLLOW_UP)} for name, group in regimes.items()},
            "factorial_by_percent": sweep,
            "nominal_tail": nominal_tail(pressure),
            "tasks": {tid: {a: {k: v for k, v in r.items() if k != "messages"} for a, r in p.items()}
                      for tid, p in panels.items()},
        }
        if history:
            result["history"] = _history(history, tasks, panels)
        return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history-dir", type=Path, help="Explicit local V3 folder for hash-checked replay")
    parser.add_argument("--write", action="store_true", help="Write JSON beneath IDIOLECT_REPORT_DIR/b-budget")
    args = parser.parse_args()
    result = audit(args.history_dir)
    if args.write:
        path = report_dir() / "b-budget" / ("replay.json" if args.history_dir else "compilation.json")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(path)
    del result["tasks"]
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
