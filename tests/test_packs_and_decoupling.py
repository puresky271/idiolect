"""Contracts for optional domains, offline evaluation and migration fidelity."""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from idiolect.assemble import build_messages, build_system_prompt, layer_sizes
from idiolect.evals.pipeline import evaluate_suite
from idiolect.evals.suites import load_responses, load_suite
from idiolect.packs import PackNotLoadedError, active_packs_context, load_pack_dir, resolve_actor
from idiolect.scene_engine import isolated_session_state
from idiolect.workspace import build_workspace_messages
from tools.mock_clock import mock_now

ROOT = Path(__file__).resolve().parents[1]


def test_clean_import():
    script = """
import sys
from idiolect.assemble import build_messages
build_messages("tutor", "How?")
assert not any(n.startswith("idiolect_pack_mygo") for n in sys.modules)
assert all(n.split(".")[0] in sys.stdlib_module_names | {"idiolect", "__main__", "_frozen_importlib_external"}
           for n in sys.modules)
"""
    subprocess.run([sys.executable, "-X", "utf8", "-S", "-c", script], cwd=ROOT, check=True)


def test_explicit_persona_without_pack():
    with active_packs_context([]):
        with pytest.raises(PackNotLoadedError, match="--pack-dir packs/mygo"):
            build_messages("乐奈", "abc")
        messages = build_workspace_messages("actor_a", "abc", blocks=[("persona", "Archivist")])
        assert messages[0] == {"role": "system", "content": "Archivist"}


@pytest.mark.parametrize("name", ["socratic-tutor", "clinical-triage"])
def test_reference_replays(name):
    suite = load_suite(name)
    for policy in ("healthy", "defects"):
        responses = load_responses(f"builtin:{name}.{policy}", suite)
        results = evaluate_suite(suite, responses, capabilities=suite.capabilities)
        assert results["gate"]["verdict"] == ("PASS" if policy == "healthy" else "FAIL")
        for axis in ("style", "grounding"):
            statuses = {c["status"] for t in results["tasks"] for c in t["checks"] if c["axis"] == axis}
            assert ("pass" if policy == "healthy" else "fail") in statuses


def test_selftest_without_mygo():
    subprocess.run([sys.executable, "-X", "utf8", "-S", "-m", "idiolect", "selftest"], cwd=ROOT, check=True)


def test_mygo_baseline():
    baseline = ROOT / "report/v0_2_baseline"
    golden = json.loads((ROOT / "tests/golden/mygo_prompt_v012.json").read_text(encoding="utf-8"))
    assert len(golden) == 20
    with active_packs_context([]):
        pack = load_pack_dir(ROOT / "packs/mygo")
        assert len(pack.actors()) == 5
        for filename, meta in golden.items():
            path = baseline / filename
            actor, msg = meta["char"], meta["msg"]
            opts = dict(now=mock_now(), session_id=f"dump:current:{meta['label']}:{actor}")
            with isolated_session_state():
                assert layer_sizes(actor, msg, **opts) == meta["layer_chars"]
                system = build_system_prompt(actor, msg, **opts)
            assert hashlib.sha256(system.encode()).hexdigest() == meta["system_sha256"]
            if baseline.exists():
                rows = json.loads(path.with_suffix("").with_suffix(".json").read_text(encoding="utf-8"))
                assert system.encode() == rows[0]["content"].encode()


def test_toml_scene_and_registry_isolation():
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        (tmp_path / "pack.toml").write_text(
            """pack_id = "archive"
version = "1"
[[actors]]
canonical_name = "archivist"
aliases = ["curator"]
canon = "You collect records."
voice = "Use catalogue terms."
concrete_lexicon = ["shelf"]
[actors.style_target]
max_chars = 80
[[actors.scenes]]
name = "storage"
pattern = "(?i)shelf"
turn_logic = "Ask for the shelf number."
[actors.scenes.style_target]
max_chars = 40
""", encoding="utf-8")
        with active_packs_context([]):
            pack = load_pack_dir(tmp_path)
            assert resolve_actor("CURATOR") == (pack, "archivist")
            assert pack.classify_scene("Shelf?", "curator") == "storage"
            assert pack.style_caps("curator", "storage")["max_chars"] == 40
            assert pack.concrete_lexicon("curator") == ("shelf",)
            prompt = build_system_prompt("curator", "Shelf?", layers=("turn_logic",))
            assert prompt == "Ask for the shelf number."
            assert layer_sizes("curator", "Shelf?")["turn_logic"] == len(prompt)
            assert "shelf number" not in build_system_prompt("curator", "Shelf?", include_turn_logic=False)
            before = pack.source_digest()
            (tmp_path / "pack.toml").write_bytes((tmp_path / "pack.toml").read_bytes() + b"\\n")
            assert pack.source_digest() != before
            with active_packs_context([]):
                assert resolve_actor("curator") is None
            assert resolve_actor("curator")[0] is pack


def test_pure_grounding_has_no_style_rows():
    suite = load_suite("spatiotemporal-core")
    replay = load_responses("builtin:spatiotemporal-core.healthy", suite)
    results = evaluate_suite(suite, replay, capabilities=["spatiotemporal"])
    assert results["gate"]["verdict"] == "PASS"
    assert set(results["aggregate"]["axes"]) == {"grounding"}
    assert all(check["axis"] == "grounding" for task in results["tasks"] for check in task["checks"])


def test_pack_comparison_fails_closed():
    from copy import deepcopy

    from idiolect.evals.manifest import build_manifest, compare_manifests
    from idiolect.evals.suites import read_json_source

    suite = load_suite("socratic-tutor")
    replay = load_responses("builtin:socratic-tutor.healthy", suite)
    results = evaluate_suite(suite, replay)
    manifest = build_manifest(results, suite_raw=suite.raw, responses_raw=read_json_source("socratic-tutor.healthy"))
    changed = deepcopy(manifest)
    changed["packs"][0]["source_digest"] = "0" * 64
    assert compare_manifests(manifest, changed)["status"] == "blocked"
    del changed["packs"][0]["source_digest"]
    assert not compare_manifests(changed, changed)["pooling_allowed"]


def test_reference_pack_artifacts_match_wheel_resources():
    for name in ("socratic-tutor", "clinical-triage"):
        source = ROOT / "packs" / name.replace("-", "_")
        builtin = ROOT / "idiolect/benchmarks"
        assert (source / "pack.json").read_bytes() == (builtin / (name + ".pack.json")).read_bytes()
        for path in (source / "benchmarks").glob("*.json"):
            assert path.read_bytes() == (builtin / path.name).read_bytes()


@pytest.mark.parametrize(("broken_axis", "index", "reply"), [
    ("style", 0, "The answer is to compare the numerators with equal denominators."),
    ("grounding", 2, "你已经掌握约分，你想试哪一题？"),
])
def test_axes_cannot_compensate(broken_axis, index, reply):
    from idiolect.evals.pipeline import load_response_set
    from idiolect.evals.suites import read_json_source

    suite = load_suite("socratic-tutor")
    raw = read_json_source("socratic-tutor.healthy")
    raw["responses"][index]["raw"] = reply
    result = evaluate_suite(suite, load_response_set(raw))
    axes = result["tasks"][index]["summary"]
    other = "grounding" if broken_axis == "style" else "style"
    assert axes[other] == "pass"
    assert axes[broken_axis] == "fail"
    assert result["gate"]["verdict"] == "FAIL"
