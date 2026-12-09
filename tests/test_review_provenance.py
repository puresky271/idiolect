"""Provenance, full-denominator recall and durable blind voting regressions."""
from __future__ import annotations

import hashlib
import json
import threading
from contextlib import closing
from copy import deepcopy
from http.client import HTTPConnection
from pathlib import Path

import pytest

from idiolect.__main__ import main
from idiolect.evals.pipeline import evaluate_suite
from idiolect.evals.review import review_alignment
from idiolect.evals.stats import validator_alignment
from idiolect.evals.suites import load_responses, load_suite
from idiolect.studio_server import AdjudicationQueue, create_server, handle_api_request


def _results():
    suite = load_suite("socratic-tutor")
    return evaluate_suite(suite, load_responses("builtin:socratic-tutor.healthy", suite))


def _labels(result):
    task = result["tasks"][0]
    check = next(c for c in task["checks"] if c["stage"] == "response" and c["status"] == "pass")
    return {"schema_version": "labels/v1", "suite_sha256": result["suite"]["sha256"],
            "response_sha256": result["responses"]["sha256"], "labels": [
                {"task_id": task["task_id"], "check": check["check"], "status": "pass",
                 "raw_sha256": hashlib.sha256(task["record"]["raw"].encode()).hexdigest()}]}


def test_sha_checked_independently_and_strict_cli(tmp_path):
    result = _results()
    document = _labels(result)
    valid = review_alignment(document, result, strict_sha=True)
    assert valid["accuracy"] == 1 and valid["provenance"] == "verified"
    for field in ("suite_sha256", "response_sha256", "raw_sha256"):
        bad = deepcopy(document)
        target = bad if field != "raw_sha256" else bad["labels"][0]
        target[field] = "e" * 64
        with pytest.raises(ValueError, match=field):
            review_alignment(bad, result)
        del target[field]
        assert review_alignment(bad, result)["provenance"] == "unverified_provenance"
        with pytest.raises(ValueError, match="unverified_provenance"):
            review_alignment(bad, result, strict_sha=True)
    human, saved = tmp_path / "labels.json", tmp_path / "results.json"
    saved.write_text(json.dumps(result), "utf-8")
    human.write_text(json.dumps(document), "utf-8")
    args = ["review", "align", "--human", str(human), "--results", str(saved), "--strict-sha"]
    assert main(args) == 0
    document.pop("suite_sha256")
    human.write_text(json.dumps(document), "utf-8")
    assert main(args) != 0


def test_direct_capture_conditional_recall_and_design_weights():
    human = dict(a="fail", b="fail", c="pass")
    auto = dict(a="fail", b="needs_review", c="fail")
    rates = validator_alignment(human, auto, strata_weights={"rare": 4, "usual": 1},
                                strata={"a": "rare", "b": "usual", "c": "usual"})
    assert rates["direct_defect_catch_rate"] == .5
    assert rates["conditional_recall_decided"] == rates["recall"] == rates["escalation_capture_rate"] == 1
    assert rates["ht_totals"] == dict(caught=4, predicted=5, positive=5)
    assert rates["weighted_precision"] == rates["weighted_recall"] == .8
    assert validator_alignment(human, {})["direct_defect_catch_rate"] == 0
    with pytest.raises(ValueError):
        validator_alignment(human, auto, strata_weights={})


def test_real_http_queue_mount_and_pragmatics_compatibility(tmp_path, monkeypatch):
    result = _results()
    result["tasks"][0].update(user="Contact x@example.org", oracle_keys=["secret_fixture"])
    path = tmp_path / "results.json"
    path.write_text(json.dumps(result), "utf-8")
    monkeypatch.setenv("IDIOLECT_STUDIO_RESULTS", str(path))
    with create_server(port=0, report_root=tmp_path) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with closing(HTTPConnection(*server.server_address, timeout=5)) as connection:
                connection.request("GET", "/api/adjudication/queue")
                response = connection.getresponse()
                payload = json.load(response)
                assert response.status == 200 and payload["items"]
        finally:
            server.shutdown()
            thread.join()
    assert not any({"auto_verdict", "expect", "oracle"} & item.keys() for item in payload["items"])
    assert all(x not in json.dumps(payload) for x in ("secret_fixture", "x@example.org", "provenance:"))
    assert payload["items"][0]["evidence_summary"] and "<redacted>" in payload["items"][0]["user"]
    body = {"text": "<think>trace</think>Hi."}
    status, analysis = handle_api_request("POST", "/api/pragmatics/check", body)
    assert status == 200 and analysis == handle_api_request("POST", "/api/pragmatics/analyze", body)[1]
    boundary = analysis["boundary"]
    assert boundary["cleaned_text"] == boundary["clean_text"] == "Hi."
    assert boundary["audit"]["cleaned_sha256"] == boundary["clean_sha256"]
    assert boundary["stripped_events"] == boundary["stripped_kinds"] and boundary["audit"]["changed"]


def test_votes_survive_reconnect_and_raters_do_not_overwrite(tmp_path):
    result = _results()
    mounted = AdjudicationQueue(result)
    labels = _labels(result)
    row = labels["labels"][0]
    key = {k: row[k] for k in ("task_id", "check")}
    def post(name, rater, **body):
        return handle_api_request("POST", "/api/" + name, {"run_id": mounted.run_id, "rater_id": rater, **body},
                                  report_root=tmp_path, results=mounted)
    status, response = post("labels/save", "A", labels=labels)
    assert status == 200
    a_path = Path(response["saved_path"])
    assert a_path == tmp_path / "labels" / mounted.run_id / "A.json"
    def read(path):
        return json.loads(path.read_text("utf-8"))
    assert read(a_path)["blind"] and read(a_path)["labels"][0]["first_vote_locked"]
    assert post("labels/save", "A", labels=[dict(row, status="fail")])[0] == 400
    assert post("labels/save", "B", labels=[dict(row, raw_sha256="f"*64)])[0] == 400
    assert post("adjudication/reveal", "B", **key)[1]["auto_verdict"] == "pass"
    mounted = AdjudicationQueue(result)
    status, response = post("labels/save", "B", labels=[row], blind=True, revealed_before_vote=False)
    assert status == 200
    b_path = Path(response["saved_path"])
    assert b_path != a_path and not read(b_path)["blind"] and read(b_path)["revealed_before_vote"]
    assert read(a_path)["blind"]
    assert post("adjudication/reveal", "A", **key)[0] == 200
    assert post("labels/save", "A", labels=[dict(row, status="fail")], blind=True)[0] == 200
    final = read(a_path)
    vote = final["labels"][0]
    assert not final["blind"] and vote["first_vote"] == "pass" and vote["first_vote_blind"]
    assert vote["status"] == "fail" and vote["revealed_before_vote"] and not vote["blind"]
    assert review_alignment(final, result, strict_sha=True)["provenance"] == "verified"


def test_reveal_scoping_is_per_task_not_whole_queue(tmp_path):
    result = _results()
    mounted = AdjudicationQueue(result)
    items = list(mounted.items.values())
    first = items[0]
    same_task_other = next(i for i in items if i["task_id"] == first["task_id"] and i["check"] != first["check"])
    other_task = next(i for i in items if i["task_id"] != first["task_id"])

    def post(name, **body):
        return handle_api_request("POST", "/api/" + name, {"run_id": mounted.run_id, "rater_id": "R", **body},
                                  report_root=tmp_path, results=mounted)

    def vote_row(item, status="pass"):
        return {"task_id": item["task_id"], "check": item["check"], "status": status, "raw_sha256": item["raw_sha256"]}

    assert post("labels/save", labels=[vote_row(first)])[0] == 200
    assert post("adjudication/reveal", task_id=first["task_id"], check=first["check"])[0] == 200
    status, saved = post("labels/save", labels=[vote_row(other_task)])
    assert status == 200
    doc = json.loads(Path(saved["saved_path"]).read_text("utf-8"))
    by_key = {(r["task_id"], r["check"]): r for r in doc["labels"]}
    assert by_key[(other_task["task_id"], other_task["check"])]["blind"] is True
    assert by_key[(other_task["task_id"], other_task["check"])]["revealed_before_vote"] is False
    assert doc["blind"] is True

    status, saved = post("labels/save", labels=[vote_row(same_task_other)])
    assert status == 200
    doc = json.loads(Path(saved["saved_path"]).read_text("utf-8"))
    by_key = {(r["task_id"], r["check"]): r for r in doc["labels"]}
    assert by_key[(same_task_other["task_id"], same_task_other["check"])]["blind"] is False
    assert by_key[(same_task_other["task_id"], same_task_other["check"])]["revealed_before_vote"] is True
