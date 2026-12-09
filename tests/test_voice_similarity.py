"""验证零依赖语型评分、语料基线与批级门禁。"""
from __future__ import annotations

import json
import math
import subprocess
import sys

import pytest

from idiolect.__main__ import main
from idiolect.evals import voice_similarity as voice
from idiolect.evals.pipeline import evaluate_suite, load_response_set
from idiolect.evals.suites import load_responses, load_suite, read_json_source
from idiolect.evals.tasks import parse_suite
from idiolect.packs import DeclarativePack, active_packs_context
from idiolect.studio_server import handle_api_request

SUITE = "mygo-voice-similarity"


def test_clean_import():
    subprocess.run([sys.executable, "-X", "utf8", "-S", "-c",
                    "import sys, idiolect.evals.voice_similarity; "
                    "assert not {'jieba','sudachipy','idiolect_pack_mygo'} & sys.modules.keys()"], check=True)


def test_features():
    for mark in ("……", "⋯⋯", "······", "..."):
        f = voice.extract_voice_features("あなた" + mark)
        assert f["punct"]["…"] == 1 and f["filler"] == 0 and f["second_person"] == 1
    f = voice.extract_voice_features("Um, I'm visiting you. あ、雨！")
    assert (f["first_person"], f["filler"], f["second_person"]) == (1, 2, 1)
    p = voice.build_voice_profile(["", "...", "猫猫", "猫猫"])
    assert (p["n"], p["total_turns"], p["silent_count"]) == (2, 4, 1)
    assert p["length"]["p99"] == 2 and p["distinct_ratio"] == 2 / 3
    assert (p["anchor_hits"], p["anchor_chars"]) == (4, 7)


@pytest.mark.parametrize("ref", [None, 0, -1, True, float("nan"), float("inf")])
def test_invalid_ref(ref):
    p = voice.build_voice_profile(["纸上有雨"])
    with pytest.raises(ValueError, match="anchor_ref"):
        voice.score_voice_profile(p, p, anchor_ref=ref)


@pytest.mark.parametrize(("record", "status"), [
    ({"raw": " "}, "empty"), ({"raw": "字", "error": "offline"}, "error"),
    ({"raw": "样本", "synthetic": "dry_run"}, "missing"), (None, "missing"),
])
def test_unusable_actor_blocks_batch(mygo_pack, record, status):
    suite = load_suite(SUITE)
    raw = read_json_source(SUITE + ".healthy")
    for r in raw["responses"]:
        if suite.task(r["task_id"]).actor == suite.tasks[0].actor:
            r.update(record or {})
    if record is None:
        raw["responses"] = [r for r in raw["responses"] if suite.task(r["task_id"]).actor != suite.tasks[0].actor]
    result = evaluate_suite(suite, load_response_set(raw))
    assert {c["status"] for c in result["voice_checks"]} == {status}
    assert result["gate"]["exit_code"] == 1


def test_mygo_gate(mygo_pack):
    baselines = mygo_pack.voice_baselines()
    assert set(baselines) == {"灯", "立希", "爱音", "素世", "乐奈"}
    assert sum(len(b["scene_baselines"]) for b in baselines.values()) == 130
    suite = load_suite(SUITE)
    assert len(suite.families) == len(suite.tasks) == 15
    for arm, code in (("healthy", 0), ("defects", 1)):
        responses = load_responses("builtin:" + SUITE + "." + arm, suite)
        assert suite.sha256 == responses.suite_sha256
        result = evaluate_suite(suite, responses)
        v = result["voice_similarity"]
        assert result["gate"]["exit_code"] == code
        assert len(v["separation"]["matrix"]) == 5
        if arm == "healthy":
            assert v["separation"]["self_identified_count"] == 5
            assert all(a["score"]["assistant_ese_rate"] == 0 for a in v["actors"].values())
        else:
            failed = {c["check"] for c in v["checks"] if c["status"] == "fail"}
            assert {"voice.assistant_ese", "voice.separation", "voice.fidelity"} <= failed


def test_independent_assistant_gate_and_declarative_pack(tmp_path):
    baseline = voice.build_voice_profile(["请放心。"] * 3)
    actor = {"canonical_name": "编目员", "aliases": ["馆员"], "canon": "编目", "voice": "简短",
             "voice_baseline": baseline, "anchor_ref": 2.5, "concrete_lexicon": ["书架"],
             "signature_tics": ["编号"], "self_references": ["本馆"]}
    (tmp_path / "pack.json").write_text(json.dumps({"pack_id": "catalog", "version": "1", "actors": [actor]}))
    suite = parse_suite({"schema_version": "benchmark-suite/v1", "suite_id": "catalog-test", "suite_version": "1",
                         "label_source": {"independent_of_responses": True}, "capabilities": ["voice-similarity"],
                         "tasks": [{"task_id": "a", "family_id": "a", "actor": "馆员", "user": "你在吗？",
                                    "kind": "voice_similarity", "expect": {"policy": "voice_similarity"}}]})
    responses = load_response_set({"schema_version": "response-set/v1",
                                   "responses": [{"task_id": "a", "raw": "请放心。"}]})
    with active_packs_context([DeclarativePack(tmp_path)]):
        result = evaluate_suite(suite, responses)
    scores = result["voice_similarity"]["actors"]["编目员"]["score"]
    assert scores["fidelity"] == 100 and scores["assistant_penalty"] == 40 and scores["composite"] == 25
    checks = {c["check"]: c["status"] for c in result["voice_checks"]}
    assert checks["voice.assistant_ese"] == "fail"
    assert all(checks[k] == "not_applicable" for k in ("voice.repetition", "voice.separation", "voice.scene_distill"))
    with active_packs_context([]):
        result = evaluate_suite(suite, responses)
        assert all(c["status"] == "missing" for c in result["voice_checks"])
        embedded = parse_suite(suite.raw | {"voice_baselines": {"馆员": {"profile": baseline, "anchor_ref": 1.5}}})
        assert evaluate_suite(embedded, responses)["voice_similarity"]["actors"]["馆员"]["score"]["anchor_ref"] == 1.5


def test_scene_weight_and_separation_tie():
    cells = {"A|x": {"n": 4, "anchor_density": 0}, "A|y": {"n": 1, "anchor_density": 5},
             "B|y": {"n": 10, "anchor_density": 10}}
    assert voice.derive_anchor_ref_from_scenes(cells, "A") == 1
    with pytest.raises(ValueError, match="anchor_ref"):
        voice.derive_anchor_ref_from_scenes(cells, "C")
    p = voice.build_voice_profile(["雨伞", "水珠", "门边"])
    s = voice.voice_separation_matrix({"A": p, "B": p}, {"A": p, "B": p}, {"A": 1., "B": 100.})
    assert s["accuracy"] == 0 and s["actors"]["A"]["margin"] == 0
    assert s["matrix"]["A"]["B"]["composite"] != s["matrix"]["A"]["A"]["composite"]


def test_cli_and_probe_bridge(mygo_pack, tmp_path, capsys):
    def cli(*args, code=0):
        assert main(list(args)) == code
        return capsys.readouterr().out

    assert SUITE in cli("--pack-dir", "packs/mygo", "bench", "list")
    assert "voice-similarity" in cli("capabilities")
    args = ("--suite", SUITE, "--responses", "builtin:" + SUITE + ".healthy")
    v = json.loads(cli("voice", "score", *args, "--json"))["voice_similarity"]
    assert "voice.separation" in cli("eval", "--no-save", "--format", "sarif", *args)
    assert "voice.assistant_ese" in cli("voice", "score", "--format", "junit", *args)
    suite = load_suite(SUITE)
    replay = load_responses(args[-1], suite)
    probe = tmp_path / "probe.jsonl"
    rows = [{"char": t.actor, "user_text": t.user, "scene": t.raw["scene"], "arm": "single",
             "reply": replay.responses[t.task_id]["raw"], "scenario": t.task_id} for t in suite.tasks]
    probe.write_text("\n".join(map(json.dumps, rows)), encoding="utf8")
    bridged = json.loads(cli("voice", "score", "--probe-jsonl", str(probe),
                             "--baseline", "packs/mygo/data/scene_char_baseline.json", "--json"))
    assert bridged["voice_similarity"] == v
    assert json.loads(cli("voice", "profile", "--input", str(probe), "--json"))["n"] == 15
    probe.write_text(json.dumps(rows[0] | {"synthetic": "dry_run"}))
    dead = json.loads(cli("voice", "score", "--probe-jsonl", str(probe), "--json", code=1))
    assert all(c["status"] == "missing" for c in dead["voice_similarity"]["checks"])
    with active_packs_context([]):
        assert main(["voice", "score", *args]) == 2
        assert "--pack-dir packs/mygo" in capsys.readouterr().err


def test_studio(mygo_pack):
    status, data = handle_api_request("GET", "/api/suites")
    assert status == 200 and SUITE in {s["suite_id"] for s in data["suites"]}
    replay = {"suite": SUITE, "responses": "builtin:" + SUITE + ".healthy"}
    status, data = handle_api_request("POST", "/api/eval/run", replay)
    assert status == 200 and data["voice_similarity"]["separation"]["accuracy"] == 1.
    body = {"actor": "Anon", "texts": ["旧伞下贴了张取件单"], "by_scene": {"schedule": ["旧伞下贴了张取件单"]}}
    status, data = handle_api_request("POST", "/api/voice/score", body)
    assert status == 200 and data["actor"] == "爱音" and data["scene_distill"]["schedule"]["n"] == 1
    assert data["score"]["anchor_ref"] == mygo_pack.voice_baselines()["爱音"]["anchor_ref"]
    for bad in ({"anchor_ref": None}, {"texts": []}, {"texts": "text"}, {"baseline": {}}):
        assert handle_api_request("POST", "/api/voice/score", body | bad)[0] == 400


def test_batch_integrity_and_manifest(mygo_pack):
    from copy import deepcopy

    from idiolect.evals.manifest import build_manifest, compare_manifests
    from idiolect.evals.pipeline import integrity_violations

    suite = load_suite(SUITE)
    replay = read_json_source(SUITE + ".healthy")
    rs = load_response_set(replay)
    result = evaluate_suite(suite, rs)
    manifest = build_manifest(result, suite_raw=suite.raw, responses_raw=replay)
    changed = deepcopy(manifest)
    changed["scorers"]["voice_similarity"]["version"] = "2.0"
    assert compare_manifests(manifest, changed)["status"] == "blocked"
    assert result["aggregate"]["quality"]["tasks"] == 15
    assert result["aggregate"]["coverage"]["families"] == 15
    assert result["aggregate"]["coverage"]["grounding_applicable_tasks"] == 0
    assert "grounding" not in result["aggregate"]["axes"]
    result["tasks"][0]["record"]["error"] = "offline"
    errors = integrity_violations(result["tasks"], rs, suite, voice_checks=result["voice_checks"])
    assert any("voice.fidelity" in e for e in errors)
    assert integrity_violations(result["tasks"][1:], rs, suite, voice_checks=[])


def test_corpus_reference_identity(mygo_pack):
    from pathlib import Path

    root = Path("packs/mygo/data")
    profiles = json.loads((root / "style_profiles.json").read_bytes())
    scenes = json.loads((root / "scene_char_baseline.json").read_bytes())
    entries = mygo_pack.voice_baselines()
    for key in ("anon", "soyo", "tomori", "taki", "rana"):
        name = mygo_pack.canonicalize_name(key)
        cells = [c for c in scenes.values() if c["char"] == name]
        assert entries[name]["profile"] == profiles[key]
        weighted = math.fsum(c["n"] * c["anchor_density"] for c in cells) / sum(c["n"] for c in cells)
        assert entries[name]["anchor_ref"] == pytest.approx(weighted, rel=1e-12)
        assert {s for s, cell in entries[name]["scene_baselines"].items() if cell["n"] >= 40} >= {
            "crisis", "comfort", "schedule"}
    with pytest.raises(ValueError, match="anchor_ref"):
        voice.score_voice_profile(profiles["anon"], profiles["anon"])
