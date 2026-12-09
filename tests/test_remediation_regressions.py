"""在生成、评测、登记和工作台入口验证审查发现的缺陷及其反控制。"""
from __future__ import annotations

import copy
import hashlib
import json
import math
import runpy
import sys
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from types import SimpleNamespace

import pytest

from idiolect import paths, studio_server
from idiolect.__main__ import main
from idiolect.adapters import ExplicitSnapshotAdapter, otel_spans_to_response_set, otel_spans_to_snapshot
from idiolect.distill.style_features import ANCHOR_WORDS, anchor_hits_chars
from idiolect.evals import manifest, mutants, runners, voice_similarity
from idiolect.evals.cli import _validate_any
from idiolect.evals.longctx import paired_families
from idiolect.evals.pipeline import Components, eval_now, evaluate_suite, evaluate_task, load_response_set
from idiolect.evals.stats import poisson_decrease_pvalue, sign_test
from idiolect.evals.suites import load_responses, load_suite, read_json_source
from idiolect.evals.tasks import Claim, parse_suite
from idiolect.evidence_contract import validate_evidence_context
from idiolect.packs import load_pack_dir
from idiolect.response_boundary import enforce_response_boundary
from idiolect.score import ab_blind


def _healthy(name="socratic-tutor", **kwargs):
    suite = load_suite(name)
    return evaluate_suite(suite, load_responses("builtin:" + name + ".healthy", suite), **kwargs)


@pytest.mark.parametrize("kind", ["current_fact", "style_only", "voice_similarity"])
def test_generation_and_scoring_use_identical_compilation(kind):
    suite = load_suite("socratic-tutor")
    task = replace(suite.tasks[0], kind=kind, capabilities=("style",))
    suite = replace(suite, tasks=(task,))
    request, = runners.plan_requests(suite, capabilities="style")
    scored = evaluate_task(task, None, enabled=["style"], components=Components(), now=eval_now())
    for key in ("messages", "messages_sha256", "trace", "applicable", "boundary_status"):
        assert request[key] == scored[key]
    if kind != "current_fact":
        assert not scored["adapter"]


def test_boundary_failure_prevents_paid_call():
    suite = load_suite("socratic-tutor")
    bad = replace(suite.tasks[0], oracle={"hidden_values": [suite.tasks[0].user]})
    request, = runners.plan_requests(replace(suite, tasks=(bad,)))
    assert request["boundary_status"] == "fail"
    with pytest.raises(ValueError, match="边界"):
        runners.run_openai_compatible(suite, [request], allow_paid=True, max_calls=1, model="fake",
                                      temperature=0, max_tokens=1, arm="fake", client=object())


@pytest.mark.parametrize("field", ["suite_id", "suite_sha256", "messages_sha256"])
def test_live_sources_require_every_binding(field):
    suite = load_suite("socratic-tutor")
    raw = read_json_source("socratic-tutor.healthy")
    raw["runner"] = {"kind": "openai-compatible"}
    for row, request in zip(raw["responses"], runners.plan_requests(suite), strict=True):
        row["messages_sha256"] = request["messages_sha256"]
    assert evaluate_suite(suite, load_response_set(raw))["gate"]["verdict"] == "PASS"
    if field == "messages_sha256":
        del raw["responses"][0][field]
        raw["responses"][0]["synthetic"] = "replay"
    else:
        del raw[field]
    result = evaluate_suite(suite, load_response_set(raw))
    assert result["gate"]["verdict"] == "FAIL"
    if field == "messages_sha256":
        assert any(c["check"] == "contract.response_binding" and c["status"] == "fail"
                   for c in result["tasks"][0]["checks"])
    else:
        assert any(field in why for why in result["integrity"])


def test_partial_telemetry_and_redaction():
    suite = load_suite("socratic-tutor")
    attrs = {"idiolect.task_id": suite.tasks[0].task_id,
             "gen_ai.output.messages": [{"role": "assistant", "content": "Recorded."}]}
    payload = {"spans": [{"attributes": attrs}]}
    options = {"observer_id": "observer", "as_of": "2026-09-12T12:00:00Z"}
    with pytest.raises(ValueError, match="redacted"):
        otel_spans_to_snapshot(payload, **options, redacted=True)
    payload["redacted"] = True
    with pytest.raises(ValueError, match="redacted"):
        otel_spans_to_snapshot(payload, **options)
    assert otel_spans_to_snapshot(payload, **options, redacted=True)["records"]
    partial = otel_spans_to_response_set(payload, suite)
    assert partial["runner"]["synthetic"] is None and "suite_sha256" not in partial
    assert partial["responses"][0]["prompt_binding"] == "incomplete_telemetry"
    assert "messages_sha256" not in partial["responses"][0]
    attrs["idiolect.redacted"] = False
    with pytest.raises(ValueError, match="redacted"):
        otel_spans_to_response_set(payload, suite)


def test_scope_uses_effective_scene():
    snap = read_json_source("snapshot.example")
    record = snap["records"][0]
    del record["scene_id"]
    snap["records"] = [record]
    adapter = ExplicitSnapshotAdapter()
    assert adapter.to_context(snap).context.current
    for scene, reason in [(None, "missing_scene_for_scope"), ("other", "out_of_scope")]:
        result = adapter.to_context(snap | {"scene_id": scene})
        assert not result.context.current and result.dropped[0]["reason"] == reason


@pytest.mark.parametrize("actor", ["socratic-en", "triage-zh", "rana"])
def test_chat_boundary_before_actor_cleanup(actor, mygo_pack, monkeypatch, capsys):
    for name in ("LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"):
        monkeypatch.setenv(name, "fake")
    monkeypatch.setattr("idiolect._completion.complete", lambda *a, **kw: ("<think>private trace</think>", "stop"))
    assert main(["chat", actor, "test"]) == 1
    output = capsys.readouterr()
    assert not output.out and "thinking" in output.err and "private trace" not in output.err
    monkeypatch.setattr("idiolect._completion.complete", lambda *a, **kw: ("<think>private trace</think>好。", "stop"))
    assert main(["chat", actor, "test"]) == 0
    assert "private trace" not in capsys.readouterr().out


@pytest.mark.parametrize(("refs", "suffix", "status", "hits", "total"), [
    ([], "[注]", "fail", 0, 1), ([], "【memo】", "pass", 1, 1), ([], "[ev-999]", "fail", 0, 1),
    ([], "[memo][fake_id]", "fail", 1, 1), (["memo", "evidence_20"], "[memo]", "fail", 1, 2),
])
def test_required_visible_citation(refs, suffix, status, hits, total):
    task = load_suite("spatiotemporal-core").task("st-citation-01")
    raw = json.loads(json.dumps(task.raw).replace("evidence_21", "memo"))
    raw["expect"]["citation"]["must_cite"] = refs
    row = evaluate_task(task.from_dict(raw), {"raw": "南侧停车场。" + suffix}, enabled=["spatiotemporal"],
                        components=Components(), response_synthetic="replay")
    check = next(c for c in row["checks"] if c["check"] == "response.citation")
    assert (check["status"], check["numerator"], check["denominator"]) == (status, hits, total)
    if hits == 0:
        assert "缺少有效引用" in check["reason"]


def test_one_uncovered_capability_blocks_otherwise_passing_suite():
    result = _healthy(capabilities="style,epistemic,long-context-stress")
    coverage = result["aggregate"]["coverage"]["by_capability"]
    assert coverage["epistemic"]["decided_checks"] > 0
    assert coverage["long-context-stress"] == {"applicable_tasks": 0, "decided_checks": 0}
    assert result["gate"]["verdict"] == "FAIL"
    assert any("long-context-stress" in r for r in result["gate"]["reasons"])


def test_two_sided_exact_test_and_large_poisson_tail():
    central = math.comb(1200, 600) / 2**1200
    assert poisson_decrease_pvalue(600, 10000, 600, 10000) == pytest.approx((1 + central) / 2, abs=1e-11)
    assert sign_test(5, 0)["p_two_sided"] == 2 / 32
    assert not sign_test(5, 0)["conclusive"] and sign_test(6, 0)["conclusive"]
    assert sign_test(0, 6)["p_two_sided"] == sign_test(6, 0)["p_two_sided"]


def test_comparison_enforces_preregistration_and_two_sided_threshold():
    def side(n, minimum, state):
        axis = {"family_status": dict.fromkeys(map(str, range(n)), state), "power": "adequate"}
        return {"aggregate": {"axes": {"style": axis}}, "suite": {"preregistration": {
            "min_families_for_claims": minimum}}}
    left, right = side(8, 6, "fail"), side(8, 9, "pass")
    def judgement():
        return manifest.compare_results(left, right, {"improvement_claim_allowed": True})["axes"]["style"]["judgement"]
    assert judgement() == "inconclusive（配对 family 数低于预注册下限）"
    right = side(8, 6, "pass")
    assert judgement() == "improved"
    left["aggregate"]["axes"]["style"]["family_status"]["0"] = "pass"
    right["aggregate"]["axes"]["style"]["family_status"]["0"] = "fail"
    assert judgement() == "no_significant_change"
    left["aggregate"]["axes"]["style"]["power"] = "underpowered"
    assert judgement() == "inconclusive（配对 family 数低于预注册下限）"


def test_only_preregistered_stress_arms_can_change_primary_verdict():
    suite = load_suite("long-context-smoke")
    responses = load_responses("builtin:long-context-smoke.healthy", suite)
    changed = dict(responses.responses)
    for task in suite.tasks:
        if task.long_context["factors"] == {"length": "short", "position": "tail"}:
            changed[task.task_id] = dict(changed[task.task_id], raw="不知道。")
    result = evaluate_suite(suite, replace(responses, responses=changed),
                            capabilities="long-context-stress,spatiotemporal")
    paired = paired_families(result)
    assert paired["family_sign_test"]["regressed"] == 0 and paired["primary_contrast"]["same"] == 2
    assert paired["any_arm_diagnostic"]["regressed"] == 2


def test_voice_extractor_matches_corpus_and_respects_explicit_lexicon(mygo_pack):
    lexicon = mygo_pack.voice_baselines()["灯"]["anchor_lexicon"]
    assert lexicon == ANCHOR_WORDS
    for text in ("荞麦", "荞麦面、面包，红茶。", "RiNG 和 ring。livehouse。", "  "):
        f = voice_similarity.extract_voice_features(text, anchor_lexicon=lexicon)
        assert (f["anchor_hits"], f["anchor_chars"]) == anchor_hits_chars([text])
    f = voice_similarity.extract_voice_features("3.25 元、红茶，咖啡。", anchor_lexicon=[])
    assert (f["n_sent"], f["punct"]["、"], f["punct"]["，"], f["anchor_hits"]) == (1, 1, 1, 0)


def test_voice_comparison_keeps_batch_unit(mygo_pack):
    name = "mygo-voice-similarity"
    suite = load_suite(name)
    left = _healthy(name)
    right = evaluate_suite(suite, load_responses("builtin:" + name + ".defects", suite))
    comparison = manifest.compare_results(left, right, {"improvement_claim_allowed": True})
    voice = comparison["voice_similarity"]
    assert len(voice["actors"]) == 5 and len(voice["checks"]) == 6
    assert voice["checks"]["voice.separation"] == {"left": "pass", "right": "fail"}
    assert voice["actors"]["灯"]["fidelity"]["delta"] < 0
    assert voice["actors"]["灯"]["scene_distill"]
    spec = left["voice_similarity"]["extractor_spec"]
    assert spec["view"] == "raw" and spec["lexicon_sha256"] == voice_similarity.describe_scorers()[
        "extractor_spec"]["lexicon_sha256"]
    assert set(comparison["axes"]["style"]["only_left"]) <= set(suite.families)


def test_labels_are_unique_and_bound_to_current_artifacts():
    suite = load_suite("socratic-tutor")
    responses = load_responses("builtin:socratic-tutor.healthy", suite)
    tid, record = next(iter(responses.responses.items()))
    row = {"task_id": tid, "check": "response.required_claims", "status": "pass",
           "raw_sha256": hashlib.sha256(record["raw"].encode()).hexdigest()}
    labels = {"schema_version": "labels/v1", "suite_sha256": suite.sha256,
              "response_sha256": responses.sha256, "labels": [row]}
    assert evaluate_suite(suite, responses, labels=labels)["gate"]["verdict"] == "PASS"
    with pytest.raises(ValueError, match="重复"):
        evaluate_suite(suite, responses, labels=labels | {"labels": [row, row]})
    for invalid in ({"suite_sha256": "0"*64}, {"response_sha256": "0"*64}, {"labels": [row | {"raw_sha256": "0"*64}]}):
        with pytest.raises(ValueError, match="绑定|raw_sha256"):
            evaluate_suite(suite, responses, labels=labels | invalid)


def test_registry_fingerprints_and_concurrent_index(tmp_path):
    suite = load_suite("socratic-tutor")
    raw = read_json_source("socratic-tutor.healthy")
    result = _healthy()
    original = manifest.build_manifest(result, suite_raw=suite.raw, responses_raw=raw)
    changed = copy.deepcopy(original)
    changed["generation"]["seed"] = 42
    assert manifest.compare_manifests(original, changed)["status"] == "blocked"
    registry = manifest.ExperimentRegistry(tmp_path)
    def save(i):
        batch = copy.deepcopy(original)
        batch["scorers"]["voice_similarity"] = {"version": str(i)}
        return registry.save(copy.deepcopy(result), batch, raw, labels_raw={"schema_version": "labels/v1"})
    with ThreadPoolExecutor(max_workers=4) as pool:
        folders = list(pool.map(save, range(4)))
    index = json.loads((tmp_path / "index.json").read_text("utf-8"))
    assert len({f.name for f in folders}) == len(index) == 4
    for folder in folders:
        _, saved = registry.load(folder)
        assert set(saved["artifacts"]) == {"results.json", "responses.json", "labels.json"}
    other = original | {"intervention": {"variables": ["prompt"]}}
    assert manifest.experiment_id_for(result, manifest=original) != manifest.experiment_id_for(result, manifest=other)


def test_contract_validation_and_all_document_types():
    suite = load_suite("socratic-tutor")
    raw = read_json_source("socratic-tutor.healthy")
    result = _healthy()
    ctx = suite.tasks[0].evidence_context
    baseline = {"schema_version": "voice-baseline/v1", "profile": {"n": 2}, "anchor_ref": 1}
    pack = json.loads((paths.ROOT / "idiolect/benchmarks/socratic-tutor.pack.json").read_text("utf-8"))
    for doc in (ctx, suite.raw, read_json_source("snapshot.example"), read_json_source("long-context-smoke"),
                raw, {"schema_version": "labels/v1"}, enforce_response_boundary("好。"), baseline, pack,
                manifest.build_manifest(result, suite_raw=suite.raw, responses_raw=raw)):
        schema, report = _validate_any(doc)
        assert report["ok"], (schema, report)
    assert not validate_evidence_context(ctx | {"permissions": {"scopes": 5}}).ok
    for value in ("train", [], [""], [2], [" "]):
        with pytest.raises(ValueError, match="any_of"):
            Claim.from_dict({"any_of": value})
        bad = copy.deepcopy(suite.raw)
        bad["tasks"][0]["expect"]["required_claims"][0]["any_of"] = value
        with pytest.raises(ValueError):
            parse_suite(bad)
    assert not _validate_any(enforce_response_boundary("好。") | {"raw_sha256": "bad"})[1]["ok"]


def test_pack_source_conflict_names_both_origins(tmp_path, monkeypatch):
    pkg = tmp_path / "remediation_pack"
    pkg.mkdir()
    (pkg / "__init__.py").touch()
    (tmp_path / "pack.py").write_text("raise AssertionError('factory ran')", encoding="utf-8")
    stale = tmp_path / "installed" / "__init__.py"
    monkeypatch.setitem(sys.modules, pkg.name, SimpleNamespace(__file__=str(stale)))
    with pytest.raises(RuntimeError, match="origin conflict") as caught:
        load_pack_dir(tmp_path)
    assert str(stale) in str(caught.value) and str(pkg) in str(caught.value)


def test_studio_resource_limits_and_recovery(monkeypatch):
    post = studio_server.handle_api_request
    for route, data in [("voice/score", {"texts": [""] * 501}),
                        ("workspace/simulate", {"user_msg": "", "blocks": [{}] * 201}),
                        ("workspace/simulate", {"user_msg": "", "fact_records": [{}] * 201}),
                        ("review/adjudicate", {"labels": [{}] * 501})]:
        assert post("POST", "/api/" + route, data)[0] == 400
    slots = studio_server._REQUEST_SLOTS
    for _ in range(4):
        assert slots.acquire(blocking=False)
    try:
        for route in studio_server._EXPENSIVE:
            status, body = post("POST", route, {})
            assert status == 429 and "并发" in body["error"]
    finally:
        for _ in range(4):
            slots.release()
    monkeypatch.setitem(studio_server._POST, "/api/selftest", lambda _: {"ok": True})
    assert post("POST", "/api/selftest") == (200, {"ok": True})


def test_wrong_stage_does_not_kill_a_mutant(monkeypatch):
    original = mutants.MUTANTS[0]
    monkeypatch.setattr(mutants, "MUTANTS", (replace(original, expected_stages=("compare",)),))
    result = mutants.run_selftest()
    assert result["summary"]["survivors"] == [original.mutant_id]
    assert not result["summary"]["ok"]


def test_failed_live_run_keeps_artifact(tmp_path, monkeypatch, capsys):
    def fail(*args, **kwargs):
        raise TimeoutError("offline stub")
    for k in ("LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"):
        monkeypatch.setenv(k, "fake")
    monkeypatch.setattr("idiolect.evals.runners.complete_detailed", fail)
    out = tmp_path / "failed.json"
    assert main(["run", "--suite", "socratic-tutor", "--yes", "--max-calls", "99", "--out", str(out)]) == 1
    assert "全部" in capsys.readouterr().err
    rows = json.loads(out.read_text("utf-8"))["responses"]
    assert rows and all(r["error"] == "TimeoutError: offline stub" for r in rows)


def test_report_dir_source_and_wheel(tmp_path, monkeypatch):
    root = tmp_path / "site-packages"
    root.mkdir()
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("IDIOLECT_REPORT_DIR", raising=False)
    monkeypatch.setattr(paths, "ROOT", root)
    assert paths.report_dir() == tmp_path / "report"
    assert manifest.default_registry_root().parent == studio_server.report_dir() == paths.report_dir()
    (root / "pyproject.toml").touch()
    assert paths.report_dir() == root / "report"


def test_blind_pairing_joins_repetitions_after_errors(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(ab_blind, "REPORT", tmp_path)
    for arm, ks in [("a", [0, 1, 2]), ("b", [2, 1, 0])]:
        rows = [{"char": "x", "prompt": "sample", "k": k, "reply": arm + str(k),
                 "error": "offline" if (arm, k) in {("a", 1), ("b", 0)} else ""} for k in ks]
        (tmp_path / f"probe_{arm}.jsonl").write_text("\n".join(map(json.dumps, rows)), encoding="utf-8")
    pair, = ab_blind.build_pairs("a", "b")
    assert pair["k"] == 2 and {pair["left"], pair["right"]} == {"a2", "b2"}
    assert capsys.readouterr().out.count("1 个") == 2

def test_wheel_resource_check_follows_generated_asset_names(tmp_path):
    verify = runpy.run_path(str(paths.ROOT / ".github/scripts/check_studio_wheel.py"))["check_assets"]
    (tmp_path / "index.html").write_text('<script src="./a.js"></script><link href="/b.css">', encoding="utf-8")
    (tmp_path / "a.js").touch()
    with pytest.raises(FileNotFoundError, match="b.css"):
        verify(tmp_path)
    (tmp_path / "b.css").touch()
    assert verify(tmp_path) == 2


def test_studio_sets_socket_timeout_before_reading(monkeypatch):
    observed = []
    socket = SimpleNamespace(settimeout=observed.append)
    monkeypatch.setattr(studio_server.BaseHTTPRequestHandler, "setup", lambda self: observed.append("setup"))
    handler = object.__new__(studio_server._StudioHandler)
    handler.request = socket
    handler.setup()
    assert observed == [30.0, "setup"]
