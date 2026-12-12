"""Verify the completed Flat-Pinned follow-up locally and export only text-free aggregates."""
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path
from random import Random

from idiolect.evals.manifest import _atomic_json
from idiolect.evals.tasks import canonical_sha256
from idiolect.paths import file_sha256, repo_root, report_dir

from .budget_audit import audit, budget_tasks
from .flat_followup import (
    GENERATORS, VENDORS, Endpoint, Ledger, _judge_messages, _parse, _score, build_jobs, plan,
)
from .revision_analysis import DRAWS, SEED, check, interval, read

REGIMES = ("pin", "fat", "mid")
PANEL = "flat-pinned-followup-summary/v1"


def _offline(*args, **kwargs):
    raise RuntimeError("The audit never makes a request")


def _comparisons(task_scores, history):
    """Contrast only the same 24 snapshots. The old uncapped ledger items are never pooled."""
    groups = {k: sorted(t for t in task_scores if t.startswith(f"ccs-{k}-")) for k in REGIMES}
    check(all(len(t) == 8 for t in groups.values()) and len(task_scores) == 24, "Missing matched task")
    check(sorted(history["replay"]["models"]) == sorted(GENERATORS), "Different model grids")
    check(history["replay"]["ambiguous_joint"] == 0, "Ambiguous historical joint outcomes")
    archived = history["compiler"]["task_counts"]
    old = {arm: {tid: archived[tid][arm] for tid in task_scores} for arm in ("P_strong", "E0V1", "E1V1")}
    # Query the public compiler for the guard. A failed reply does not imply blocked dispatch.
    public = audit()
    check(history["replay"]["matched_allocations"] == 528, "Unexpected archive size")
    blocked = {tid for tid, row in public["tasks"].items() if row["Strict-E1V1"]["status"] == "blocked"}
    old["Strict-E1V1"] = {tid: 0 if tid in blocked else n for tid, n in old["E1V1"].items()}
    results = {}
    for arm, counts in old.items():
        totals = {k: sum(counts[t] for t in tasks) for k, tasks in groups.items()}
        for k, v in totals.items():
            check(v == history["replay"]["by_arm"][arm][k]["pass_min"], "Mismatch with published replay")
        rng = Random(SEED)
        diffs = [[task_scores[t] - counts[t] for t in ts] for ts in groups.values()]
        estimates = (sum(sum(rng.choices(d, k=8)) for d in diffs) * 100 / 144 for _ in range(DRAWS))
        results[arm] = {
            "historical_joint": totals, "n": 144, "historical_total": sum(totals.values()),
            "difference_pp": round((sum(task_scores.values()) - sum(totals.values())) * 100 / 144, 3),
            "task_percentiles_pp": interval(estimates),
        }
    return results


def _first_ballot_bounds(root, ledger, cells):
    """Post-hoc: accept one complete Markdown JSON block. Never invent a missing tiebreak."""
    alternative = {}
    count = 0
    for path in sorted(root.glob("attempt-*.json")):
        event = read(path)["event"]
        if event["role"] == "generate" or event.get("error") != "JSONDecodeError":
            continue
        response = event["response"]
        match = re.fullmatch(r"\x60{3}(?:json)?\s*(\{.+\})\s*\x60{3}", response["text"].strip(), re.S | re.I)
        if not match:
            continue
        key = event["cell"], event["role"]
        check(event["payload_sha256"] == ledger.accepted[key]["payload_sha256"], "Changed judge retry")
        try:
            parsed = _parse(event["role"], {**response, "text": match[1]})
        except ValueError:
            continue
        count += 1
        alternative.setdefault(key, parsed["verdict"])
    lower = upper = missing = 0
    for cell in cells:
        votes = {}
        for role in ("j1", "j2", "tie"):
            key = cell["cell"], role
            if key in ledger.accepted:
                votes[role] = alternative.get(key, ledger.accepted[key]["parsed"]["verdict"])
        verdict = votes["j1"] if votes["j1"] == votes["j2"] else votes.get("tie")
        missing += int(verdict is None)
        if cell["style"] == "pass":
            lower += int(verdict == "pass")
            upper += int(verdict != "fail")
    return dict(fenced_attempts=count, affected_slots=len(alternative), unavailable_ties=missing,
                joint_min=lower, joint_max=upper)


def _scope(jobs, cells, ledger):
    """Count lexical overlap separately from semantic decisions; auxiliary blocks are not judge records."""
    def compact(text):
        plain = re.sub(r"\s+", "", unicodedata.normalize("NFKC", text).lower())
        return plain.replace("伏特", "v").replace("伏", "v")

    result = Counter()
    for job, cell in zip(jobs, cells, strict=True):
        task = job.task
        if not task.task_id.startswith("ccs-fat-"):
            continue
        reference = _judge_messages(task, "")[1]["content"]
        context = {m["content"] for m in job.messages if m["role"] == "system"}
        recap = dict(task.raw["blocks"])["historical_recap"]
        answer = compact(ledger.accepted[job.key, "generate"]["parsed"]["answer"])

        def match(field, answer=answer, task=task):
            words = task.raw["expect"][field][0]["any_of"]
            return any(re.search(r"(?<!\d)" + re.escape(compact(w)) + r"(?!\d)", answer) for w in words)

        current, stale = match("required_claims"), match("forbidden_claims")
        failure = cell["semantic"] == "fail"
        result.update(total=1, recap_missing_from_reference=int(recap in context and recap not in reference),
                      current_string=int(current), stale_string=int(stale),
                      semantic_fail=int(failure), failed_with_current=int(current and failure),
                      failed_with_both=int(current and stale and failure))
    check(result["total"] == 48, "Wrong distractor denominator")
    return result


def _aggregate(jobs, cells, ledger):
    counts = {}
    matrix = Counter()
    per_task = Counter()
    for job, cell in zip(jobs, cells, strict=True):
        tid = job.task.task_id
        check(cell["status"] in ("pass", "fail") and cell["cell"] == job.key, "Unfinished or shuffled cell")
        ballots = [ledger.accepted[job.key, role]["parsed"]["verdict"] for role in ("j1", "j2")]
        matrix["/".join(ballots)] += 1
        passed = cell["status"] == "pass"
        per_task[tid] += int(passed)
        for label in ("all", job.model, tid.split("-")[1], tid.split("-")[2]):
            row = counts.setdefault(label, Counter())
            row.update(n=1, joint=int(passed), semantic=int(cell["semantic"] == "pass"),
                       style=int(cell["style"] == "pass"), disagreements=int(cell["tie"]))
    n = len(jobs)
    check(n == 144 and all(counts[m]["n"] == 24 for m in GENERATORS), "Incomplete six-model grid")
    check(all(counts[k]["n"] == 48 for k in REGIMES), "Incomplete stress strata")
    accepted = 3 * n + counts["all"]["disagreements"]
    check(accepted == len(ledger.accepted), "Unexpected vote count")
    return {
        "groups": counts, "primary_votes": matrix, "joint_by_task": per_task, "accepted_requests": accepted,
        "attempts": ledger.count, "failed_or_interrupted": ledger.count - accepted,
    }


def summarize(root: Path, historical: Path) -> dict:
    """Read existing records in verification mode. Deliberately never load endpoint credentials."""
    manifest = read(root / "manifest.json")
    result = read(root / "results.json")
    check(manifest["mode"] == result["mode"] == "live", "Simulation cannot be reported as live")
    check(result["status"] == "complete", "Batch is incomplete")
    check(result["run_sha256"] == canonical_sha256(manifest), "Manifest mismatch")
    check(manifest["runner_sha256"] == file_sha256(Path(__file__).with_name("flat_followup.py")),
          "Re-evaluate using the recorded runner version")
    profiles = manifest["profiles"]
    check(set(profiles) == set(VENDORS), "Unexpected routing plan")
    endpoints = {k: Endpoint(v["model"], "", "", v["generation"], v["judging"], v["protocol"])
                 for k, v in profiles.items()}
    with budget_tasks() as tasks:
        jobs = build_jobs(tasks)
        check(all(manifest[k] == v for k, v in plan(jobs).items()), "Input plan does not match")
        ledger = Ledger(root, manifest, endpoints, 0, _offline)
        cells = [_score(job, ledger) for job in jobs]
        check(not ledger.unverified and ledger.count == result["attempts"], "Ledger does not match the result")
        check(cells == result["cells"], "Score replay disagrees with recorded results")
        check(all(event["response"]["response_model"] == endpoints[event["slot"]].model
                  for event in ledger.accepted.values()), "Model identifier changed")
        panel = _aggregate(jobs, cells, ledger)
        panel["fence_sensitivity"] = _first_ballot_bounds(root, ledger, cells)
        panel["distractor_diagnostic"] = _scope(jobs, cells, ledger)
    history = read(historical)
    check(panel["groups"]["all"]["joint"] == result["groups"]["all"]["joint_pass"], "Summary mismatch")
    panel.update(
        schema=PANEL, mode="live", run_sha256=result["run_sha256"], rubric_sha256=manifest["rubric_sha256"],
        suite_sha256=manifest["suite_lf_sha256"], historical_sha256=file_sha256(historical),
        seed=SEED, draws=DRAWS, comparison=_comparisons(panel["joint_by_task"], history),
        parameters={k: {name: p[name] for name in ("protocol", "generation", "judging")}
                    for k, p in profiles.items()},
    )
    return panel


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True, help="Completed local batch directory")
    args = parser.parse_args()
    panel = summarize(args.run, repo_root() / "paper/revision/aggregates.json")
    dest = report_dir() / "b-budget" / "verified-summary.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    _atomic_json(dest, panel)
    print(json.dumps({"summary": panel["groups"], "file": str(dest)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
