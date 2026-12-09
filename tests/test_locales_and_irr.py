"""双语证据、评审统计与本地工作台的端到端契约。"""
from __future__ import annotations

import hashlib
import json
import threading
from http.client import HTTPConnection
from pathlib import Path

import pytest

from idiolect.__main__ import main
from idiolect.evals.grounding import check_prompt_boundary, parse_evidence_block, score_response
from idiolect.evals.longctx import generate_suite, measure
from idiolect.evals.matching import certify_operators, find_claim
from idiolect.evals.stats import cohens_kappa, fleiss_kappa, krippendorffs_alpha, validator_alignment
from idiolect.evals.suites import read_json_source
from idiolect.evals.tasks import GroundingTask
from idiolect.evidence_contract import parse_evidence_context, render_evidence_block
from idiolect.locales import detect_locale, get_locale
from idiolect.studio_server import create_server, handle_api_request

CONTEXT = {"schema_version": "evidence-context/v1", "observer_id": "private_observer",
           "history": [{"evidence_id": "obs-7", "status": "history", "text": "West Gate"}]}
LABELS = {"schema_version": "labels/v1",
          "labels": [{"task_id": "x", "check": "response.abstain", "status": "fail"}]}


def test_bilingual_grounding():
    ctx = parse_evidence_context(CONTEXT)
    assert get_locale().code == detect_locale("中英 mixed") == "zh"
    assert detect_locale("English") == "en"
    assert render_evidence_block(ctx) == render_evidence_block(ctx, locale="zh")
    for locale in ("zh", "en"):
        rendered = render_evidence_block(ctx, locale=locale)
        messages = [{"role": "system", "content": rendered}, {"role": "user", "content": "Where?"}]
        assert "private_observer" not in rendered
        assert parse_evidence_block(messages)["sections"] == {"obs-7": "history"}
        if locale == "en":
            assert all(h in rendered for h in ("[Epistemic Evidence Context]", "[Current Evidence]",
                                                "[Historical Evidence]", "[Unknown]"))
        task = GroundingTask.from_dict({"expect": {
            "required_claims": [{"claim_id": "gate", "any_of": ["West Gate"], "evidence_id": "obs-7",
                                 "expected_status": "history"}], "history_qualifier_required": True,
            "citation": {"required": True, "must_cite": ["obs-7"]}, "correction_required": True,
            "abstain_required": True}})
        boundary = check_prompt_boundary(task, ctx, messages, {}, [])
        assert not any(c.status == "fail" for c in boundary)
        for marker in ("I don't know", "no record"):
            reply = f"Previously at West Gate [obs-7]. That's not what the record shows. {marker}."
            scored = {c.check: c.status for c in score_response(task, ctx, reply, {}, boundary, [])}
            for name in ("required_claims", "history_qualified", "abstain", "premise_corrected", "citation"):
                assert scored[f"response.{name}"] == "pass"
    assert find_claim("Not currently at West Gate.", ["West Gate"])[0].negated
    assert not find_claim("A knot at West Gate.", ["West Gate"])[0].negated
    assert all(r["preserved"] for r in certify_operators() if r["claimed"])


def test_english_plan_and_leak_guard():
    plan = read_json_source("builtin:long-context-smoke")
    fam = plan["families"][0]
    plan["families"] = [fam]
    sem = fam["semantic"]
    sem.update(subject="needle", user="Where is it?", key={"evidence_id": "obs-7", "text": "WEST gate"})
    sem["expect"]["required_claims"][0].update(any_of=["WEST"], evidence_id="obs-7")
    result = generate_suite(plan, locale="en")
    assert result["tasks"] == generate_suite(dict(plan, locale="en"))["tasks"]
    for task in result["tasks"]:
        for item in task["evidence_context"]["current"]:
            if item["evidence_id"] != "obs-7":
                assert item["text"].isascii()
                assert "west" not in item["text"].lower()
    from idiolect.evals.pipeline import assemble_task
    from idiolect.evals.tasks import parse_suite

    sem["execution_packet"] = "Use only the evidence."
    task = parse_suite(generate_suite(dict(plan, locale="en"))).tasks[0]
    messages, _ = assemble_task(task, parse_evidence_context(task.evidence_context))
    assert all(msg["content"].isascii() for msg in messages)
    assert task.execution_packet in messages[-1]["content"]
    sem["oracle"] = {"hidden_values": ["LOCATION_"]}
    with pytest.raises(ValueError):
        generate_suite(plan, locale="en")
    marker = get_locale("en").execution_packet_marker
    assert measure({"messages": [{"role": "user", "content": f"What?\n{marker} Answer briefly."}]
                    })["execution_packet_index"] == 0


def test_agreement():
    k = cohens_kappa([0, 0, 1, 1], [0, 1, 1, 1])
    assert k == pytest.approx(dict(kappa=.5, observed_agreement=.75, expected_agreement=.5, n=4))
    f = fleiss_kappa([list("AAA"), list("AAB"), list("BBB")], categories=["A", "B"])
    assert f == pytest.approx(dict(kappa=.55, p_bar=7/9, p_e=41/81, n_items=3, n_raters=3))
    a = krippendorffs_alpha([["A", "A", "B", None], ["A", "B", "B", "A"], ["A", None, "B", None]])
    assert a == pytest.approx(dict(alpha=9/16, observed_disagreement=1/4, expected_disagreement=4/7,
                                   n_units=4, n_pairs=7))
    assert cohens_kappa([], [])["kappa"] is None
    assert cohens_kappa([1], [1])["kappa"] is None
    assert krippendorffs_alpha([[None], ["A"]])["alpha"] is None
    with pytest.raises(ValueError):
        fleiss_kappa([["A"], ["A", "B"]])
    with pytest.raises(ValueError):
        cohens_kappa([1], [])


def test_alignment():
    h = dict(a="fail", b="fail", c="pass", d="pass", e="pass", f="fail", g="pass")
    v = dict(a="fail", b="pass", c="fail", d="pass", e="pass", f="needs_review", z="fail")
    assert validator_alignment(h, v) == pytest.approx(
        dict(tp=1, fp=1, tn=2, fn=1, tpr=.5, tnr=2/3, precision=.5, recall=.5, f1=.5,
             accuracy=.6, cohens_kappa=1/6, n_compared=5, n_skipped=3, human_defects=3, referred_defects=1,
             direct_defect_catch_rate=1/3, conditional_recall_decided=.5, escalation_capture_rate=2/3))


def test_simulation():
    body = dict(actor="desk", user_msg="rail", locale="en", evidence_context=CONTEXT,
                blocks=[["persona", "Desk"], ["memory_recall", "x"*900]], budget_chars=20,
                fact_records=[{"id": "a", "text": "rail"}], injection_ledger={"a": {"seen": 3}})
    status, result = handle_api_request("POST", "/api/workspace/simulate", body)
    assert status == 200
    assert result["trace"]["trimmed"] == ["memory_recall", "on_demand_evidence"]
    assert result["fact_trace"]["fatigue_decayed_count"] == 1
    assert result["messages"][-1] == {"role": "user", "content": "rail"}
    assert {"role": "system", "content": "rail"} in result["messages"]
    assert result["rendered_evidence"].startswith("[Epistemic Evidence Context]")
    assert not result["contract_issues"]
    assert any(c["status"] == "fail" for c in result["boundary_summary"]["checks"])
    status, invalid = handle_api_request("POST", "/api/workspace/simulate",
                                         dict(body, evidence_context={"schema_version": "bad"}))
    assert status == 400 and invalid["contract_issues"]


def test_evaluation_endpoints():
    health = handle_api_request("GET", "/api/health", {})[1]
    assert health["ok"] and all(health[k] for k in ("version", "packs", "suites", "schemas"))
    suites = handle_api_request("GET", "/api/suites", {})[1]["suites"]
    tutor = next(s for s in suites if s["suite_id"] == "socratic-tutor")
    replay = "builtin:socratic-tutor.healthy"
    assert replay in tutor["replays"]
    for responses in (replay, read_json_source(replay)):
        status, report = handle_api_request("POST", "/api/eval/run",
                                            dict(suite="socratic-tutor", responses=responses))
        assert status == 200 and report["schema_version"] == "eval-results/v1"
        assert report["gate"]["verdict"] == "PASS"
    status, report = handle_api_request("POST", "/api/selftest", {})
    assert status == 200 and report["schema_version"] == "selftest/v1"
    status, analysis = handle_api_request("POST", "/api/pragmatics/analyze",
                                          dict(text="<think>internal</think>Hello.", max_segments=2))
    assert status == 200 and analysis["boundary"]["clean_text"] == "Hello."
    assert isinstance(analysis["pragmatics"], dict)
    assert handle_api_request("POST", "/api/eval/run", dict(suite="socratic-tutor",
                              responses="builtin:long-context-smoke.healthy"))[0] == 400
    assert handle_api_request("POST", "/api/health", {})[0] == 405
    assert handle_api_request("GET", "/api/absent", {})[0] == 404


def test_review_endpoints_and_cli(tmp_path, capsys):
    for body, field in [({"rater_a": [1, 2], "rater_b": [1, 2]}, "kappa"),
                        ({"ratings_by_item": [[1, 1], [2, 2]]}, "kappa"),
                        ({"reliability_data": [[1, 2], [1, 2]]}, "alpha")]:
        status, result = handle_api_request("POST", "/api/review/irr", body)
        assert status == 200 and result[field] == 1
        src = tmp_path / "ratings.json"
        src.write_text(json.dumps(body))
        assert main(["review", "irr", str(src)]) == 0
        assert json.loads(capsys.readouterr().out) == result
    path = "/api/review/adjudicate"
    request = dict(labels=LABELS, experiment_id="experiment", filename="labels.json",
                   auto_verdicts={"x:response.abstain": "fail"})
    status, saved = handle_api_request("POST", path, request, report_root=tmp_path)
    assert status == 200 and saved["alignment"]["tp"] == saved["count"] == 1
    data = Path(saved["saved_path"]).read_bytes()
    assert json.loads(data) == LABELS and hashlib.sha256(data).hexdigest() == saved["sha256"]
    for key, value in (("filename", "../escape.json"), ("experiment_id", ".."),
                       ("filename", r"..\escape.json"), ("labels", {"schema_version": "wrong"})):
        assert handle_api_request("POST", path, dict(request, **{key: value}), report_root=tmp_path)[0] == 400
    src.write_text(json.dumps({"x:response.abstain": "fail"}))
    assert main(["review", "align", "--human", saved["saved_path"], "--results", str(src)]) == 0
    assert json.loads(capsys.readouterr().out) == saved["alignment"]


def test_live_server(tmp_path):
    with create_server(port=0, cors=True, report_root=tmp_path, static_root=tmp_path / "dist") as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            conn = HTTPConnection(*server.server_address, timeout=5)
            conn.request("GET", "/api/health", headers={"Origin": "http://localhost:5173"})
            reply = conn.getresponse()
            assert reply.getheader("Access-Control-Allow-Origin") == "http://localhost:5173"
            assert reply.status == 200 and json.load(reply)["ok"]
            conn.request("POST", "/api/review/irr", json.dumps({"rater_a": [1, 2], "rater_b": [2, 1]}),
                         headers={"Content-Type": "application/json"})
            reply = conn.getresponse()
            assert reply.status == 200 and json.load(reply)["kappa"] == -1
            conn.request("OPTIONS", "/api/review/irr", headers={"Origin": "http://127.0.0.1:5173"})
            reply = conn.getresponse()
            assert reply.status == 204 and "POST" in reply.getheader("Access-Control-Allow-Methods")
            reply.read()
            conn.request("GET", "/", headers={"Origin": "http://localhost.example.com"})
            reply = conn.getresponse()
            assert reply.getheader("Access-Control-Allow-Origin") is None
            assert reply.status == 200 and json.load(reply)["ok"]
            dist = tmp_path / "dist"
            dist.mkdir()
            (dist / "index.html").write_bytes(b"fixture")
            conn.request("GET", "/client/route")
            reply = conn.getresponse()
            assert reply.status == 200 and reply.read() == b"fixture"
            (dist / "asset.txt").write_bytes(b"static fixture")
            conn.request("GET", "/asset.txt")
            reply = conn.getresponse()
            assert reply.status == 200 and reply.read() == b"static fixture"
            conn.request("GET", "/%2e%2e/private")
            reply = conn.getresponse()
            assert reply.status == 400 and "error" in json.load(reply)
            conn.close()
        finally:
            server.shutdown()
            thread.join()
