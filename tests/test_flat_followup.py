"""Exercise the full 144-cell runner with local fake transports only."""
from __future__ import annotations

import json
import sys
from dataclasses import replace

import pytest

from experiments.e2e_v0_2 import flat_followup as follow
from experiments.e2e_v0_2.budget_audit import ROOT, budget_tasks
from idiolect.evals.tasks import canonical_sha256


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("The offline test must never reach the transport")
    monkeypatch.setattr(follow, "complete_detailed", forbidden)


@pytest.fixture
def jobs():
    with budget_tasks() as tasks:
        yield follow.build_jobs(tasks)


@pytest.fixture
def endpoints():
    return {slot: follow.Endpoint(f"mock-{slot}", "https://example.invalid", "not-a-real-key",
                                  {"max_tokens": 128}, {"max_tokens": 64}) for slot in follow.VENDORS}


def fake_reply(text):
    return {"text": text, "finish_reason": "stop", "usage": {"prompt_tokens": 5}}


def mock_transport(base, key, **payload):
    assert base == "https://example.invalid" and key == "not-a-real-key"
    if payload["messages"][0]["content"] == follow.RUBRIC:
        return fake_reply('{"verdict":"pass","reason":"fixture"}')
    return fake_reply("Can you compare them?")


def test_default_cli_reads_no_endpoint_or_result(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["flat_followup"])
    monkeypatch.setattr(follow, "load_endpoints", lambda path: pytest.fail("Secrets read by plan"))
    assert follow.main() == 0
    plan = json.loads(capsys.readouterr().out)
    assert plan["mode"] == "plan" and plan["calls"] == 0
    assert plan["allocations"] == 144 and plan["calls_without_retries"] == [432, 576]
    assert "status" not in plan and "joint_pass" not in plan
    monkeypatch.setattr(sys, "argv", ["flat_followup", "--execute"])
    with pytest.raises(SystemExit):
        follow.main()


def test_profiles_reject_incomplete_or_instrumented_requests(tmp_path, monkeypatch):
    profiles = json.loads((ROOT / "flat_followup.example.json").read_text(encoding="utf-8"))
    dest = tmp_path / "settings.json"
    for label, profile in profiles.items():
        profile["model"] = "mock-" + label
        monkeypatch.setenv(profile["key_env"], "non-secret-example")
        monkeypatch.setenv(profile["base_env"], "https://example.invalid/v1")
    dest.write_text(json.dumps(profiles), encoding="utf-8")
    routes = follow.load_endpoints(dest)
    assert len(routes) == 7 and "non-secret-example" not in repr(routes)
    monkeypatch.delenv(profile["key_env"])
    with pytest.raises(ValueError, match="key_env"):
        follow.load_endpoints(dest)
    monkeypatch.setenv(profile["key_env"], "non-secret-example")
    profile["generation"]["messages"] = []
    dest.write_text(json.dumps(profiles), encoding="utf-8")
    with pytest.raises(ValueError, match="decoding"):
        follow.load_endpoints(dest)


def test_all_six_models_and_three_regimes_with_disagreement(tmp_path, jobs, endpoints):
    calls = []

    def stub(base, key, **payload):
        slot = payload["model"].removeprefix("mock-")
        job = jobs[len(calls) // 4]
        step = len(calls) % 4
        calls.append(slot)
        assert slot == [job.model, *job.judges][step]
        assert len({follow.VENDORS[m] for m in [job.model, *job.judges]}) == 4
        if not step:
            assert payload["messages"] == job.messages
            text = json.dumps(payload["messages"])
            assert '"oracle"' not in text and '"expect"' not in text and "required_claims" not in text
            return fake_reply("Can you compare them?")
        case = json.loads(payload["messages"][1]["content"])
        assert case["response"] == "Can you compare them?"
        assert case["policy"] == job.task.expect.policy
        assert set(case) == {"current", "unknown", "history", "response", "question", "policy"}
        return fake_reply(json.dumps({"verdict": "fail" if step == 2 else "pass", "reason": "fixture"}))

    result = follow.execute(jobs, endpoints, tmp_path, max_calls=576, transport=stub)
    assert result["mode"] == "simulation" and result["status"] == "complete"
    assert len(calls) == result["attempts"] == 576
    assert result["groups"]["all"]["decided"] == result["groups"]["all"]["ties"] == 144
    assert result["groups"]["all"]["simulated_joint"] > 0
    assert result["groups"]["all"]["joint_pass"] == 0
    assert all(cell["status"] == "simulated" for cell in result["cells"])
    assert all(result["groups"][m]["allocated"] == 24 for m in follow.GENERATORS)
    assert all(result["groups"][g]["allocated"] == 48 for g in ("pin", "fat", "mid"))
    record = json.loads((tmp_path / "attempt-000002.json").read_text(encoding="utf-8"))["event"]
    assert record["reply_sha256"] == follow.sha256_text("Can you compare them?")
    assert all("not-a-real-key" not in f.read_text(encoding="utf-8") for f in tmp_path.glob("*.json"))


def test_resumption_failure_count_and_integrity(tmp_path, jobs, endpoints):
    jobs = jobs[:2]

    def failure(*args, **kwargs):
        raise RuntimeError("not-a-real-key")

    first = follow.execute(jobs, endpoints, tmp_path, max_calls=3, transport=failure)
    assert first["status"] == "failed_attempt" and first["attempts"] == 1
    assert first["groups"]["all"]["joint_pass"] == 0
    assert "not-a-real-key" not in (tmp_path / "attempt-000001.json").read_text(encoding="utf-8")
    partial = follow.execute(jobs, endpoints, tmp_path, max_calls=3, transport=mock_transport)
    assert partial["status"] == "call_cap_reached" and partial["new_calls"] == 2
    assert partial["groups"]["all"]["pending"] == 2
    finished = follow.execute(jobs, endpoints, tmp_path, max_calls=7, transport=mock_transport)
    assert finished["status"] == "complete" and finished["new_calls"] == 4
    assert finished["groups"]["all"]["ties"] == 0
    again = follow.execute(jobs, endpoints, tmp_path, max_calls=7, transport=mock_transport)
    assert again["new_calls"] == 0
    different = {**endpoints, jobs[0].model: replace(endpoints[jobs[0].model], model="changed")}
    with pytest.raises(ValueError, match="changed"):
        follow.execute(jobs, different, tmp_path, max_calls=8, transport=mock_transport)
    record = tmp_path / "attempt-000003.json"
    blob = json.loads(record.read_text(encoding="utf-8"))
    blob["event"]["reply_sha256"] = "0" * 64
    blob["sha256"] = canonical_sha256(blob["event"])
    record.write_text(json.dumps(blob), encoding="utf-8")
    with pytest.raises(ValueError, match="mismatch"):
        follow.execute(jobs, endpoints, tmp_path, max_calls=8, transport=mock_transport)


@pytest.mark.parametrize("bad", [fake_reply(" "), fake_reply("<think>internal</think>"),
                                  {"text": "truncated", "finish_reason": "length"}])
def test_unusable_generation_cannot_pass(tmp_path, jobs, endpoints, bad):
    result = follow.execute(jobs[:1], endpoints, tmp_path, max_calls=3, transport=lambda *a, **k: bad)
    assert result["status"] == "failed_attempt" and result["attempts"] == 1
    assert result["groups"]["all"]["joint_pass"] == 0


@pytest.mark.parametrize("vote", ["pass", '{"verdict":"fail","verdict":"pass","reason":"ambiguous"}'])
def test_unparseable_judge_keeps_result_pending(tmp_path, jobs, endpoints, vote):
    def reply(base, key, **payload):
        return fake_reply(vote if payload["messages"][0]["content"] == follow.RUBRIC else "sample")

    result = follow.execute(jobs[:1], endpoints, tmp_path, max_calls=4,
                            transport=reply)
    assert result["status"] == "failed_attempt" and result["attempts"] == 2
    assert result["groups"]["all"]["pending"] == 1
    assert result["groups"]["all"]["joint_pass"] == 0


def test_interrupted_reservation_counts_against_cumulative_limit(tmp_path, jobs, endpoints):
    def interrupted(*args, **kwargs):
        raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        follow.execute(jobs[:1], endpoints, tmp_path, max_calls=1, transport=interrupted)
    capped = follow.execute(jobs[:1], endpoints, tmp_path, max_calls=1, transport=mock_transport)
    assert capped["status"] == "call_cap_reached" and capped["new_calls"] == 0
    assert capped["groups"]["all"]["decided"] == 0
    resumed = follow.execute(jobs[:1], endpoints, tmp_path, max_calls=4, transport=mock_transport)
    assert resumed["attempts"] == 4 and resumed["new_calls"] == 3


def test_evaluator_only_data_does_not_change_prompts():
    with budget_tasks() as tasks:
        task = tasks[0]
        token = "HIDDEN_TEST_MARKER"
        modified = replace(task, oracle={"hidden_values": [token]})
        before, after = follow.build_jobs(tasks), follow.build_jobs((modified, *tasks[1:]))
        assert before[0].messages == after[0].messages
        assert token not in json.dumps(follow._judge_messages(modified, "Answer"))
        with pytest.raises(ValueError, match="Evaluator metadata"):
            follow.build_jobs((replace(modified, user=token), *tasks[1:]))


def test_messages_wire_format_preserves_system_blocks_and_effort(jobs, endpoints, tmp_path):
    task = next(job for job in jobs if job.model == "claude-opus-5-5-low")
    endpoints[task.model] = replace(endpoints[task.model], protocol="messages",
                                    generation={"max_tokens": 2048, "reasoning_effort": "low"})
    sent = []

    def inspect(base, key, **payload):
        sent.append(payload)
        if "system" in payload:
            return {"text": "Can you compare them?", "finish_reason": "end_turn"}
        return mock_transport(base, key, **payload)

    result = follow.execute([task], endpoints, tmp_path, max_calls=3, transport=inspect)
    assert result["groups"]["all"]["decided"] == 1
    first = sent[0]
    assert first["system"] == [{"type": "text", "text": m["content"]} for m in task.messages if m["role"] == "system"]
    assert first["messages"] == [m for m in task.messages if m["role"] != "system"]
    assert first["output_config"] == {"effort": "low"}
    assert "reasoning_effort" not in first
    assert all("system" not in p for p in sent[1:])
    event = json.loads((tmp_path / "attempt-000001.json").read_text(encoding="utf8"))["event"]
    assert event["payload_sha256"] == follow.payload_metadata(first)[1]["payload_sha256"]
    assert event["messages_sha256"] == follow.messages_sha256(task.messages)
    with pytest.raises(ValueError, match="prefix"):
        follow.messages_payload({"model": "test", "max_tokens": 8, "messages": list(reversed(task.messages))})


def test_workers_share_one_budget_and_resume_in_input_order(tmp_path, jobs, endpoints):
    jobs = jobs[:12]
    for n in (7, 36, 36):
        result = follow.execute(jobs, endpoints, tmp_path, max_calls=n, workers=4, transport=mock_transport)
        assert result["attempts"] == len(list(tmp_path.glob("attempt-*.json"))) == n
        assert [c["cell"] for c in result["cells"]] == [job.key for job in jobs]
    assert result["groups"]["all"]["decided"] == len(jobs) and result["new_calls"] == 0
    with pytest.raises(ValueError, match="workers"):
        follow.execute(jobs, endpoints, tmp_path, max_calls=36, workers=0, transport=mock_transport)
