"""Offline transport, invalid comparison and restart contracts for live experiments."""
from __future__ import annotations

import hashlib
import io
import json
from copy import deepcopy
from types import SimpleNamespace

import pytest

from idiolect import _completion
from idiolect.evals import manifest, scheduler
from idiolect.evals.pipeline import evaluate_suite, load_response_set
from idiolect.evals.runners import plan_requests, run_openai_compatible
from idiolect.evals.suites import load_suite, read_json_source
from idiolect.evals.tasks import parse_suite
from idiolect.packs import digest_files

RESPONSE = {"id": "completion-1", "model": "server-version", "choices": [
    {"message": {"content": "  sample "}, "finish_reason": "length"}],
    "usage": {"completion_tokens": 5, "prompt_tokens": 3, "total_tokens": 8,
              "completion_tokens_details": {"reasoning_tokens": 2}}}
PARAMS = dict(allow_paid=True, max_calls=30, model="requested", temperature=.7, max_tokens=40)


class Fake:
    def __init__(self, outcomes=()):
        self.chat = self.completions = self
        self.sent = []
        self.outcomes = iter(outcomes)

    def create(self, **params):
        self.sent.append(params)
        result = next(self.outcomes, RESPONSE)
        if isinstance(result, BaseException):
            raise result
        return result


def test_wire_provenance_and_legacy_completion(monkeypatch):
    sent = []
    def send(request, timeout):
        sent.append(request.data)
        stream = io.BytesIO(json.dumps(RESPONSE).encode())
        stream.headers = {"x-request-id": "request-5"}
        return stream
    monkeypatch.setattr(_completion, "build_opener", lambda *_: SimpleNamespace(open=send))
    args = ("https://offline.invalid", "test-key")
    result = _completion.complete_detailed(*args, model="requested", messages=[], seed=3)
    assert result["payload_sha256"] == hashlib.sha256(sent[0]).hexdigest()
    assert result["request_id"] == "request-5" and result["response_model"] == "server-version"
    assert result["sent_params"] == {"model": "requested", "seed": 3} and result["latency_sec"] >= 0
    assert result["usage"] == dict(prompt_tokens=3, completion_tokens=5, total_tokens=8, reasoning_tokens=2)
    assert _completion.complete(*args, messages=[]) == ("  sample ", "length")


def test_all_twelve_misbound_rows_block_comparison_before_sign_test():
    suite = load_suite("spatiotemporal-core")
    raw = read_json_source("spatiotemporal-core.healthy")
    def evaluate(batch):
        result = evaluate_suite(suite, load_response_set(batch), capabilities="spatiotemporal")
        return result, manifest.build_manifest(result, suite_raw=suite.raw, responses_raw=batch)
    good, gm = evaluate(raw)
    assert len(raw["responses"]) == 12
    for row in raw["responses"]:
        row["messages_sha256"] = "0" * 64
    bad, bm = evaluate(raw)
    assert bad["gate"]["verdict"] == "FAIL" and good["gate"]["verdict"] == "PASS"
    assert manifest.compare_manifests(gm, bm)["status"] == "invalid_comparison"
    diff = manifest.compare_results(bad, good, manifest.compare_manifests(gm, gm))
    assert diff["status"] == "invalid_comparison" and diff["improvement_claim_allowed"] is False
    assert not diff["axes"] and len(diff["manifest"]["reasons"]) == 12


def test_live_observations_self_compare_and_keep_empty_in_denominator():
    suite = load_suite("socratic-tutor")
    requests = plan_requests(suite)
    blank = deepcopy(RESPONSE)
    blank["choices"][0].update(message={"content": ""}, finish_reason="stop")
    fake = Fake([blank])
    raw = run_openai_compatible(suite, requests, arm="one", client=fake, **PARAMS)
    assert len(fake.sent) == len(raw["responses"]) == len(requests)
    assert all("seed" not in payload for payload in fake.sent)
    for item in [raw["runner"], *raw["responses"]]:
        assert item["requested_seed"] == item["sent_seed"] == item["seed_support_status"] == "unset"
    result = evaluate_suite(suite, load_response_set(raw))
    quality = result["aggregate"]["quality"]
    assert quality["empty"] == 1 and quality["truncated"] == len(requests) - 1
    assert result["aggregate"]["axes"]["style"]["family_status"][requests[0]["task_id"]] == "fail"
    assert result["tasks"][1]["record"]["usage"]["reasoning_tokens"] == 2
    legacy = deepcopy(raw)
    legacy["responses"][0]["error"] = "EMPTY_CONTENT"
    older = evaluate_suite(suite, load_response_set(legacy))
    assert older["aggregate"]["quality"]["empty"] == 1 and older["aggregate"]["quality"]["error"] == 0
    m = manifest.build_manifest(result, suite_raw=suite.raw, responses_raw=raw)
    assert manifest.compare_manifests(m, m)["status"] == "comparable"


def test_seed_capability_is_per_attempt():
    suite = load_suite("socratic-tutor")
    fake = Fake([TypeError("unexpected keyword argument 'seed'"), TimeoutError("offline"), RESPONSE])
    raw = run_openai_compatible(suite, plan_requests(suite), arm="one", client=fake, seed=91, **PARAMS)
    reject, timeout, ok = raw["responses"]
    assert [r["seed_support_status"] for r in (reject, timeout, ok)] == ["unsupported", "unknown", "supported"]
    assert not reject["retryable"] and timeout["retryable"] and not ok["retryable"]
    assert reject["sent_seed"] == "unset" and ok["sent_seed"] == fake.sent[-1]["seed"] == 91
    assert raw["runner"]["requested_seed"] == 91 and raw["runner"]["seed_support_status"] == "unknown"


def test_file_hash_portability_and_binary_identity(tmp_path):
    for suffix, same in [(".py", True), (".json", True), (".bin", False)]:
        path = tmp_path / ("artifact" + suffix)
        path.write_bytes(b"a\r\nb")
        first = manifest._file_sha256(path), digest_files(tmp_path, [path])
        path.write_bytes(b"a\nb")
        second = manifest._file_sha256(path), digest_files(tmp_path, [path])
        assert [(a == b) for a, b in zip(first, second)] == [same, same]


def _arms():
    suite = load_suite("socratic-tutor")
    raw = deepcopy(suite.raw)
    for t in raw["tasks"]:
        t["blocks"] = [["current_state", "check the evidence"]]
    return {"base": suite, "alternate": parse_suite(raw)}


def test_interleaving_retry_resume_and_native_exports(tmp_path, monkeypatch):
    arms = _arms()
    plan = scheduler.plan_allocation(arms, allocation_seed=9, replicates=2)
    assert plan == scheduler.plan_allocation(dict(reversed(list(arms.items()))), allocation_seed=9, replicates=2)
    assert len({s["allocation_id"] for s in plan}) == len(plan) == 12
    for a, b in zip(plan[::2], plan[1::2]):
        assert a["block_id"] == b["block_id"] and a["task_id"] == b["task_id"] and a["arm"] != b["arm"]
    limited = RuntimeError("rate limited")
    limited.status_code = 429
    fake = Fake([limited, RESPONSE, ValueError("permanent")])
    monkeypatch.setattr(scheduler.time, "sleep", lambda *_: None)
    args = dict(PARAMS, allocation_seed=9, replicates=2, seed=24, client=fake)
    with pytest.raises(PermissionError, match="预算"):
        scheduler.run_interleaved(arms, tmp_path, **(args | {"max_calls": len(plan)}))
    exports = scheduler.run_interleaved(arms, tmp_path, **args)
    before = (tmp_path / "attempts.jsonl").read_bytes()
    journal = [json.loads(line) for line in before.splitlines()]
    assert len(fake.sent) == len(journal) == len(plan) + 1
    assert [e["attempt"] for e in journal[:3]] == [1, 2, 1]
    assert [e["record"]["retryable"] for e in journal[:3]] == [True, False, False]
    for arm, paths in exports.items():
        for path in paths:
            raw = load_response_set(json.loads(path.read_text("utf-8")))
            result = evaluate_suite(arms[arm], raw)
            assert raw.arm == arm and not raw.issues
            assert all(t["record"]["prompt_binding"] == "bound" for t in result["tasks"])
    assert scheduler.run_interleaved(arms, tmp_path, **args) == exports
    assert before == (tmp_path / "attempts.jsonl").read_bytes() and len(fake.sent) == len(journal)
    with pytest.raises(ValueError, match="冻结"):
        scheduler.run_interleaved(arms, tmp_path, **(args | {"seed": 25}))


def test_empty_ablation_and_interruption(tmp_path):
    arms = _arms()
    fake = Fake([KeyboardInterrupt()])
    args = dict(PARAMS, allocation_seed=1, client=fake)
    with pytest.raises(ValueError, match="空消融"):
        scheduler.run_interleaved(dict(arms, alternate=arms["base"]), tmp_path, **args)
    assert not fake.sent
    with pytest.raises(KeyboardInterrupt):
        scheduler.run_interleaved(arms, tmp_path, **args)
    scheduler.run_interleaved(arms, tmp_path, **args)
    journal = [json.loads(line) for line in (tmp_path / "attempts.jsonl").read_text("utf-8").splitlines()]
    assert len(fake.sent) == len(journal) == len({e["allocation_id"] for e in journal})
    assert journal[0]["record"]["error"] == "interrupted_delivery_unknown"
    assert journal[0]["record"]["sent_seed"] == "unset" and journal[0]["record"]["payload_sha256"]


def test_setup_failure_consumes_no_attempt_and_partial_ablation_is_visible(tmp_path, monkeypatch):
    arms = _arms()
    raw = deepcopy(arms["alternate"].raw)
    raw["tasks"][0].pop("blocks")
    arms["alternate"] = parse_suite(raw)
    args = dict(PARAMS, allocation_seed=3)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    with pytest.raises(RuntimeError, match="LLM_API_KEY"):
        scheduler.run_interleaved(arms, tmp_path, **args)
    assert not (tmp_path / "pending.json").exists() and not (tmp_path / "attempts.jsonl").exists()
    warnings = json.loads((tmp_path / "allocation.json").read_text("utf-8"))["prompt_diff_warnings"]
    assert warnings[0]["unchanged_tasks"] == [raw["tasks"][0]["task_id"]]
    fake = Fake()
    scheduler.run_interleaved(arms, tmp_path, client=fake, **args)
    assert len(fake.sent) == 2 * len(raw["tasks"])
