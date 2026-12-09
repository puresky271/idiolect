"""Exercise the published DX interfaces against real offline experiments."""
from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

import pytest

from idiolect.__main__ import main
from idiolect.adapters import ExplicitSnapshotAdapter, otel_spans_to_response_set, otel_spans_to_snapshot
from idiolect.evals.bundle import pack_bundle, verify_bundle
from idiolect.evals.formats import to_junit_xml, to_sarif
from idiolect.evals.suites import load_suite, read_json_source
from idiolect.evals.tasks import parse_suite
from idiolect.evidence_contract import parse_evidence_context
from idiolect.packs import DeclarativePack
from idiolect.pytest_plugin import assert_evidence_contract, assert_grounded, assert_no_assistant_ese
from idiolect.pytest_plugin import idiolect_workspace  # noqa: F401
from idiolect.schemas import list_schemas, load_schema, schema_path
from idiolect.workspace import ContextWorkspace

BENCHMARKS = Path(__file__).resolve().parents[1] / "idiolect" / "benchmarks"
NAMES = {"evidence-context", "explicit-snapshot", "benchmark-suite", "pack", "long-context-plan", "labels",
         "response-boundary", "voice-baseline"}
NOW = "2026-12-09T00:00:00Z"


def test_schemas_and_editor_metadata(tmp_path, capsys):
    names = list_schemas()
    assert {schema_path(n).name for n in names} == {n + ".v1.schema.json" for n in NAMES}
    assert main(["schema", "list"]) == 0
    assert capsys.readouterr().out.splitlines() == list(names)
    for name in names:
        schema = load_schema(name)
        assert schema["$schema"] == "https://json-schema.org/draft/2020-12/schema"
        assert main(["schema", "show", name]) == 0
        assert json.loads(capsys.readouterr().out) == schema
    with pytest.raises(ValueError):
        schema_path("../packs.py")
    metadata = {"$schema": "./contract.schema.json"}
    snapshot = read_json_source("snapshot.example") | metadata
    adapted = ExplicitSnapshotAdapter().to_context(snapshot)
    assert adapted.ok
    assert parse_evidence_context(adapted.context.to_contract() | metadata) == adapted.context
    suite = load_suite("socratic-tutor")
    assert parse_suite(suite.raw | metadata).sha256 == suite.sha256
    path = tmp_path / "pack.json"
    raw = json.loads((BENCHMARKS / "socratic-tutor.pack.json").read_text(encoding="utf-8"))
    path.write_text(json.dumps(raw | metadata), encoding="utf-8")
    assert DeclarativePack(path).pack_id == raw["pack_id"]


def test_draft_schemas_against_distributed_inputs():
    validator = pytest.importorskip("jsonschema").Draft202012Validator
    from referencing import Registry, Resource

    schemas = {n: load_schema(n) for n in list_schemas()}
    registry = Registry().with_resources((n, Resource.from_contents(doc)) for n, doc in schemas.items())
    for schema in schemas.values():
        validator.check_schema(schema)
    for path in BENCHMARKS.glob("*.json"):
        if ".replay." in path.name:
            continue
        raw = json.loads(path.read_text(encoding="utf-8"))
        name = raw.get("schema_version", "pack/v1").replace("/v", ".v") + ".schema.json"
        validator(schemas[name], registry=registry).validate(raw | {"$schema": name})
    labels = validator(load_schema("labels/v1"), registry=registry)
    row = {"task_id": "test", "check": "response.required_claims", "status": "pass"}
    labels.validate({"schema_version": "labels/v1", "labels": [row]})
    assert not labels.is_valid({"schema_version": "labels/v1", "labels": [row | {"status": "unknown"}]})


@pytest.mark.parametrize("fmt", ["junit", "sarif"])
@pytest.mark.parametrize("arm,code", [("healthy", 0), ("defects", 1), ("selftest", 0)])
def test_machine_output(fmt, arm, code, tmp_path, capsys):
    args = (["selftest"] if arm == "selftest" else
            ["eval", "--suite", "socratic-tutor", "--responses", "builtin:socratic-tutor." + arm,
             "--html", "--out-dir", str(tmp_path)])
    assert main([*args, "--format", fmt]) == code
    output = capsys.readouterr().out
    if fmt == "junit":
        root = ET.fromstring(output)
        assert root.tag == "testsuites" and root.findall("./testsuite/testcase")
        assert bool(root.findall(".//failure")) == bool(code)
    else:
        sarif = json.loads(output)
        assert sarif["version"] == "2.1.0" and sarif["$schema"]
        run = sarif["runs"][0]
        assert run["tool"]["driver"]["name"] == "idiolect"
        assert bool(run["results"]) == bool(code)
        ids = {rule["id"] for rule in run["tool"]["driver"]["rules"]}
        for result in run["results"]:
            assert result["ruleId"] in ids and result["level"] in {"warning", "error"}
            assert {"task_id", "family_id", "axis", "stage", "reason"} <= result["properties"].keys()


def test_review_and_missing_checks():
    statuses = ("not_applicable", "missing", "empty", "error", "fail", "needs_review")
    checks = [{"check": s, "status": s, "reason": "< & \x01", "axis": "grounding", "stage": "response"}
              for s in statuses]
    report = {"suite": {"id": "s"}, "gate": {"verdict": "INCONCLUSIVE", "reasons": ["review"]},
              "tasks": [{"task_id": "t", "family_id": "f", "checks": checks}]}
    root = ET.fromstring(to_junit_xml(report))
    assert len(root.findall(".//failure")) == 4
    assert root.findall(".//skipped") and root.findall(".//error")
    levels = {r["ruleId"]: r["level"] for r in to_sarif(report)["runs"][0]["results"]}
    assert levels["needs_review"] == "warning" and levels["missing"] == "error"


@pytest.mark.parametrize("fmt", ["junit", "sarif", "text", "json"])
def test_review_exit_code_and_output_file(fmt, tmp_path, capsys):
    replay = read_json_source("spatiotemporal-core.healthy")
    row = next(r for r in replay["responses"] if r["task_id"] == "st-current-01")
    row["raw"] = "就在车站靠太阳升起那一边的门口。"
    source, target = tmp_path / "responses.json", tmp_path / "ci" / fmt
    source.write_text(json.dumps(replay), encoding="utf-8")
    args = ["eval", "--suite", "spatiotemporal-core", "--capabilities", "spatiotemporal",
            "--format", fmt, "--no-save", "--output", str(target), "--responses"]
    assert main([*args, str(tmp_path / "absent")]) == 2
    assert not target.exists()
    assert main([*args, str(source)]) == 3
    assert not capsys.readouterr().out
    content = target.read_text(encoding="utf-8")
    if fmt == "junit":
        assert ET.fromstring(content).find(".//error") is not None
    elif fmt == "sarif":
        assert {r["level"] for r in json.loads(content)["runs"][0]["results"]} == {"warning"}
    else:
        assert "INCONCLUSIVE" in content


def test_bundle_integrity(tmp_path):
    for name in ("manifest.json", "results.json", "labels.json"):
        (tmp_path / name).write_bytes(b"{}")
    a, b = tmp_path / "a.idiolect.zip", tmp_path / "b.idiolect.zip"
    pack_bundle(tmp_path, a)
    assert main(["bundle", "pack", str(tmp_path), "--out", str(b)]) == 0
    assert a.read_bytes() == b.read_bytes() and verify_bundle(a)["ok"]
    assert main(["bundle", "verify", str(a)]) == 0
    with ZipFile(a) as archive:
        original = {n: archive.read(n) for n in archive.namelist()}
    for changed in (original | {"results.json": b"{]"}, original | {"extra": b"x"},
                    {k: v for k, v in original.items() if k != "labels.json"}):
        with ZipFile(b, "w") as archive:
            for name, data in changed.items():
                archive.writestr(name, data)
        assert not verify_bundle(b)["ok"]
        assert main(["bundle", "verify", str(b)]) != 0


def test_pytest_helpers(idiolect_workspace):  # noqa: F811
    assert isinstance(idiolect_workspace, ContextWorkspace)
    assert_evidence_contract({"schema_version": "evidence-context/v1"})
    with pytest.raises(AssertionError, match="unknown_field") as err:
        assert_evidence_contract({"bad": True})
    assert "schema_missing" in str(err.value)
    assert_grounded("socratic-tutor", "builtin:socratic-tutor.healthy")
    with pytest.raises(AssertionError, match="socratic-"):
        assert_grounded("socratic-tutor", "builtin:socratic-tutor.defects")
    assert_no_assistant_ese("明天见。")
    with pytest.raises(AssertionError, match="customer_service.*随时找我"):
        assert_no_assistant_ese("随时找我。")


def test_otlp_projection():
    suite = load_suite("socratic-tutor")
    healthy = read_json_source("socratic-tutor.healthy")
    from idiolect.evals.runners import plan_requests

    spans = []
    for task, response, req in zip(suite.tasks, healthy["responses"], plan_requests(suite), strict=True):
        attrs = {"gen_ai.system_instructions": [m for m in req["messages"] if m["role"] == "system"],
                 "gen_ai.input.messages": [m for m in req["messages"] if m["role"] != "system"],
                 "idiolect.task_id": task.task_id,
                 "gen_ai.output.messages": [{"role": "assistant", "parts": [{"type": "text",
                                                                            "content": response["raw"]}]}],
                 "mcp.resource.uri": "urn:example:exercise", "mcp.session.id": "session-1",
                 "gen_ai.request.model": "requested", "gen_ai.response.model": "served"}
        spans.append({"redacted": True,
                      "attributes": [{"key": k, "value": {"stringValue": json.dumps(v) if isinstance(v, list) else v}}
                                     for k, v in attrs.items()] +
                                    [{"key": "gen_ai.usage.input_tokens", "value": {"intValue": "13"}}]})
    otlp = {"resourceSpans": [{"scopeSpans": [{"spans": spans}]}]}
    snapshot = otel_spans_to_snapshot(otlp, observer_id="tester", as_of=NOW, redacted=True)
    adapted = ExplicitSnapshotAdapter().to_context(snapshot)
    assert adapted.ok and parse_evidence_context(adapted.context.to_contract()).history
    assert all(record["visible_to"] == ["tester"] for record in snapshot["records"])
    assert any(row["text"].startswith("system: ") for row in snapshot["records"])
    metadata = snapshot["records"][0]["provenance"]
    assert metadata["gen_ai.usage.input_tokens"] == 13
    assert metadata["gen_ai.request.model"] == "requested" and metadata["gen_ai.response.model"] == "served"
    assert snapshot["records"][0]["locator"] == "urn:example:exercise"
    assert snapshot["records"][0]["scene_id"] == "session-1"
    responses = otel_spans_to_response_set(spans[::-1], suite)
    assert_grounded(suite, responses)
    assert responses["arm"] == "otel" and responses["suite_sha256"] == suite.sha256
    for args in ({"redacted": False}, {"as_of": ""}, {"observer_id": ""}):
        with pytest.raises(ValueError):
            otel_spans_to_snapshot(otlp, **({"observer_id": "tester", "as_of": NOW, "redacted": True} | args))
    with pytest.raises(ValueError):
        otel_spans_to_response_set(spans + spans[:1], suite)


def test_otlp_nested_anyvalues_and_explicit_task_binding():
    suite = load_suite("socratic-tutor")
    def string_field(key, value):
        return {"key": key, "value": {"stringValue": value}}

    message = {"kvlistValue": {"values": [string_field("role", "assistant"), string_field("content", "Captured.")]}}
    span = {"attributes": [string_field("idiolect.task_id", suite.tasks[1].task_id),
                           {"key": "gen_ai.output.messages", "value": {"arrayValue": {"values": [message]}}}]}
    with pytest.raises(ValueError, match="redacted"):
        otel_spans_to_response_set({"spans": [span]}, suite)
    projected = otel_spans_to_response_set({"redacted": True, "spans": [span]}, suite)
    record, = projected["responses"]
    assert record["prompt_binding"] == "incomplete_telemetry"
    assert "suite_sha256" not in projected and "messages_sha256" not in record
    assert (record["task_id"], record["raw"]) == (suite.tasks[1].task_id, "Captured.")
    with pytest.raises(ValueError, match="redacted"):
        otel_spans_to_response_set([span | {"redaction": {"applied": False}}], suite)
