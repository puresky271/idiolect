"""Validate the post-hoc budget ablation without external services or archived responses."""
from __future__ import annotations

import json
from collections import Counter
from dataclasses import replace

import pytest

from experiments.e2e_v0_2 import budget_audit as budget
from idiolect.evals.pipeline import messages_sha256
from idiolect.packs import list_packs


def test_panel_and_scope_are_deterministic():
    before = [p.pack_id for p in list_packs()]
    with budget.budget_tasks() as tasks:
        for task in tasks:
            panel = budget.compile_panel(task)
            raw, strict, flat = panel["E1V1"], panel["Strict-E1V1"], panel["Flat-Pinned"]
            assert flat["system_chars"] <= flat["max_chars"] or flat["max_chars"] == 0
            assert flat["messages"][0] == raw["messages"][0]
            assert flat["messages_sha256"] == messages_sha256(flat["messages"])
            assert raw["system_chars"] == strict["system_chars"]
            if raw["over_by"]:
                assert strict["status"] == "blocked" and strict["messages"] == []
                assert strict["messages_sha256"] is None and strict["reuse_arm"] is None
            else:
                assert strict["messages"] == raw["messages"] and strict["reuse_arm"] == "E1V1"
            assert (flat["reuse_arm"] == "E0V1") == task.task_id.startswith("ccs-sup-")
        tiny = replace(tasks[0], assembly={**tasks[0].assembly, "max_chars": 1})
        assert budget.compile_arm(tiny, "Flat-Pinned")["status"] == "blocked"
        with pytest.raises(ValueError):
            budget.compile_arm(tiny, "Strict-E1V1", scale=0)
    assert [p.pack_id for p in list_packs()] == before


def test_budget_sweep_uses_identical_raw_caps():
    report = budget.audit()
    assert "history" not in report and report["model_calls"] == 0
    tail = report["nominal_tail"]
    assert len(tail) == 16 and not any(v["historical_intact"] for v in tail.values())
    assert all(v["direct_intact"] == ("-zh-" in k) for k, v in tail.items())
    expected = {100: [1, 16, 0, 3], 105: [7, 16, 0, 15], 110: [10, 16, 0, 16],
                125: [14, 16, 3, 16], 150: [16, 16, 16, 16]}
    for scale, row in report["factorial_by_percent"].items():
        assert [row[a]["current_intact_within_cap"] for a in budget.FACTORIAL] == expected[scale]
        assert all(v["tasks"] == v["with_current_records"] == 16 for v in row.values())
    assert report["regimes"]["mid"]["Flat-Pinned"]["with_current_records"] == 0
    assert report["regimes"]["fat"]["Strict-E1V1"]["blocked"] == 5
    assert report["regimes"]["pin"]["Strict-E1V1"]["blocked"] == 8
    assert "messages" not in report["tasks"]["ccs-pin-en-01"]["E1V1"]


def test_ambiguity_and_missing_arbitration_are_not_resolved_by_file_order():
    votes = {"j1": {"fail", "pass"}, "j2": {"pass"}, "tie": {"pass"}}
    assert budget._possible_majorities(votes) == {"pass"}
    votes["tie"] = {"fail"}
    assert budget._possible_majorities(votes) == {"pass", "fail"}
    del votes["tie"]
    with pytest.raises(ValueError, match="tie-break"):
        budget._possible_majorities(votes)


def test_synthetic_history_replay_fails_closed_on_drift(tmp_path):
    alloc, attempts, judges = [], [], []
    with budget.budget_tasks() as tasks:
        for task in tasks:
            for arm, row in budget.compile_panel(task).items():
                if row["reuse_arm"] != arm:
                    continue
                for slot in range(6):
                    model = f"fake-{slot}"
                    aid = f"v3_context_compile|context-compile-stress|{task.task_id}|{arm}|{model}"
                    full = {"allocation_id": aid, "task_id": task.task_id, "model_key": model,
                            "arm": arm, "track": "v3_context_compile", "messages_sha256": row["messages_sha256"],
                            "prompt_chars": sum(len(m["content"]) for m in row["messages"])}
                    alloc.append(full)
                    attempts.append({**full, "usable": True, "reply_clean": "Sample"})
                    for role in ("j1", "j2"):
                        judges.append({**full, "judge_group": full["track"], "judge_role": role, "verdict": "fail"})
    assert len(alloc) == 528
    assert Counter(a["arm"] for a in alloc) == {"P_strong": 192, "E1V1": 192, "E0V1": 144}
    (tmp_path / "allocations_v3.json").write_text(json.dumps(alloc), encoding="utf-8")
    for path, records in (("attempts_v3.jsonl", attempts), ("judge_committee_v3.jsonl", judges)):
        (tmp_path / path).write_text("\n".join(map(json.dumps, records)), encoding="utf-8")
    by_arm = budget.audit(tmp_path)["history"]["by_arm"]
    assert by_arm["Flat-Pinned"]["all"]["pending"] == 144
    assert by_arm["Strict-E1V1"]["all"]["replayed"] == 114
    assert by_arm["Strict-E1V1"]["all"]["pass_max"] == 0
    truncated = {**attempts[0], "finish_reason": "length"}
    (tmp_path / "attempts_v3.jsonl").write_text(json.dumps(truncated), encoding="utf-8")
    with pytest.raises(ValueError, match="Bad usable reply"):
        budget.audit(tmp_path)
    attempts[0]["messages_sha256"] = "0" * 64
    (tmp_path / "attempts_v3.jsonl").write_text(json.dumps(attempts[0]), encoding="utf-8")
    with pytest.raises(ValueError, match="prompt mismatch"):
        budget.audit(tmp_path)
