"""Check the follow-up audit on synthetic outputs without authenticating or submitting a job."""
from __future__ import annotations

import json
from collections import Counter

import pytest

from experiments.e2e_v0_2 import flat_followup as follow
from experiments.e2e_v0_2 import flat_report
from idiolect.evals.tasks import canonical_sha256
from idiolect.paths import repo_root


def test_summary_disallows_fake_and_partial_runs(tmp_path):
    for mode, state, error in (("simulation", "complete", "Simulation"), ("live", "failed_attempt", "incomplete")):
        (tmp_path / "manifest.json").write_text(json.dumps({"mode": mode}), encoding="utf8")
        (tmp_path / "results.json").write_text(json.dumps({"mode": mode, "status": state}), encoding="utf8")
        with pytest.raises(ValueError, match=error):
            flat_report.summarize(tmp_path, tmp_path / "not_needed.json")


def test_identity_grid_audits_exactly_24_tasks_and_rejects_altered_scores(tmp_path, monkeypatch):
    def example_api(base, key, **payload):
        assert base == "https://example.invalid" and key == "mock-secret"
        prompt = payload["messages"]
        text = '{"verdict":"pass","reason":"synthetic"}' if prompt[0]["content"] == follow.RUBRIC else "A short test."
        return {"text": text, "finish_reason": "stop", "response_model": payload["model"]}

    historical = repo_root() / "paper/revision/aggregates.json"
    monkeypatch.setattr(follow, "complete_detailed", example_api)
    endpoints = {name: follow.Endpoint(f"stub-{name}", "https://example.invalid", "mock-secret",
                                       {"max_tokens": 50}, {"max_tokens": 80}) for name in follow.VENDORS}
    with follow.budget_tasks() as tasks:
        jobs = follow.build_jobs(tasks)
        result = follow.execute(jobs, endpoints, tmp_path, max_calls=432, workers=3)
    assert result["status"] == "complete" and result["attempts"] == 432

    def reject(*args, **kwargs):
        pytest.fail("Replay cannot call a provider")

    monkeypatch.setattr(follow, "complete_detailed", reject)
    verified = flat_report.summarize(tmp_path, historical)
    assert verified["primary_votes"] == Counter({"pass/pass": 144})
    assert verified["accepted_requests"] == 432
    assert verified["distractor_diagnostic"]["recap_missing_from_reference"] == 42
    assert verified["fence_sensitivity"]["affected_slots"] == 0
    assert verified["fence_sensitivity"]["joint_max"] == verified["groups"]["all"]["joint"]
    assert len(verified["joint_by_task"]) == 24
    assert not any("sup" in task for task in verified["joint_by_task"])
    assert [verified["comparison"][k]["historical_total"] for k in
            ("P_strong", "E0V1", "E1V1", "Strict-E1V1")] == [49, 54, 139, 62]
    assert not any(v in json.dumps(verified) for v in ("mock-secret", "stub-", "example.invalid", "A short test."))
    path = tmp_path / "attempt-000001.json"
    raw = json.loads(path.read_text("utf8"))
    raw["event"]["reply_sha256"] = "bogus"
    raw["sha256"] = canonical_sha256(raw["event"])
    path.write_text(json.dumps(raw), encoding="utf8")
    with pytest.raises(ValueError, match="mismatch"):
        flat_report.summarize(tmp_path, historical)


def test_fenced_first_vote_never_manufactures_a_tiebreak(tmp_path):
    class Recorded:
        accepted = {
            ("cell", role): {"payload_sha256": "original", "parsed": {"verdict": "pass"}}
            for role in ("j1", "j2")
        }

    cell = {"cell": "cell", "style": "pass"}
    for number, vote in enumerate(("fail", "pass")):
        ballot = json.dumps({"verdict": vote, "reason": "fixture"})
        event = {"cell": "cell", "role": "j1", "error": "JSONDecodeError", "payload_sha256": "original",
                 "response": {"text": "```json\n" + ballot + "\n```", "finish_reason": "stop"}}
        (tmp_path / f"attempt-{number}.json").write_text(json.dumps({"event": event}), encoding="utf8")
    result = flat_report._first_ballot_bounds(tmp_path, Recorded(), [cell])
    assert result == {"affected_slots": 1, "fenced_attempts": 2, "unavailable_ties": 1, "joint_min": 0, "joint_max": 1}
