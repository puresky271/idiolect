"""Locale, activation, sentence parity and orthogonal long-context regressions."""
from __future__ import annotations

import json
import re
from copy import deepcopy

import pytest

from idiolect.__main__ import main
from idiolect.distill import style_features
from idiolect.evals.grounding import parse_evidence_block
from idiolect.evals.longctx import measure, paired_families
from idiolect.evals.pipeline import evaluate_suite
from idiolect.evals.preflight import audit_suite
from idiolect.evals.runners import plan_requests
from idiolect.evals.suites import load_responses, load_suite
from idiolect.evals.tasks import parse_suite
from idiolect.evals.voice_similarity import extract_voice_features
from idiolect.locales import get_locale


@pytest.mark.parametrize("name", ["socratic-tutor", "clinical-triage"])
def test_bilingual_prompts_and_real_coverage(name, capsys):
    suite = load_suite(name)
    for task, request in zip(suite.tasks, plan_requests(suite), strict=True):
        block = parse_evidence_block(request["messages"])
        text = request["messages"][block["index"]]["content"]
        code = task.actor.rsplit("-", 1)[-1]
        if code == "en":
            assert task.assembly["locale"] == code
        assert text.startswith(get_locale(code).block_header) and get_locale(code).guidance_line in text
    assert main(["bench", "audit", name, "--json"]) == 0
    report = json.loads(capsys.readouterr().out)
    assert report["families"] == len(suite.families) < report["min_families_for_claims"]
    assert report["languages"] == {"en": 1, "zh": len(suite.tasks) - 1}
    assert report["mechanisms"]["current"] == 1
    assert report["mechanisms"]["unknown"] == (2 if name == "clinical-triage" else 1)
    assert report["policies"]["abstain"] == 1 and "underpowered" in report["warnings"]
    assert "zero_activation: turn_logic" in report["warnings"]


def test_preflight_measures_activation_and_not_configuration(capsys, mygo_pack):
    raw = deepcopy(load_suite("spatiotemporal-core").raw)
    before = audit_suite(parse_suite(raw), capabilities="spatiotemporal")
    assert before["mechanisms"]["valid_until"] == 0 and before["mechanisms"]["hidden_values"] > 0
    current = next(t["evidence_context"]["current"][0] for t in raw["tasks"] if t["evidence_context"].get("current"))
    current["valid_until"] = "2026-12-31T00:00:00+09:00"
    assert audit_suite(parse_suite(raw), capabilities="spatiotemporal")["mechanisms"]["valid_until"] == 1
    assert main(["bench", "audit", "long-context-smoke", "--capabilities", "long-context-stress,spatiotemporal",
                 "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["mechanisms"]["budget_trim"] == 1
    raw = deepcopy(load_suite("mygo-five-showcase").raw)
    raw["tasks"] = [dict(raw["tasks"][0], actor="灯", user="我一直在哭，快撑不住了")]
    assert audit_suite(parse_suite(raw))["mechanisms"]["turn_logic"] == 1
    raw["tasks"][0]["assembly"] = {"include_turn_logic": False}
    assert audit_suite(parse_suite(raw))["mechanisms"]["turn_logic"] == 0


@pytest.mark.parametrize(("text", "sentences"), [("A. B.", 2), ("3.25 元。好！", 2), ("A... B。", 1), ("", 0)])
def test_distill_and_runtime_split_identically(text, sentences, monkeypatch):
    monkeypatch.setattr(style_features, "_cn_tokens", lambda _: [])
    feature = style_features.turn_features(text, lang="cn")
    runtime = extract_voice_features(text)
    assert feature.n_sent == runtime["n_sent"] == sentences
    assert feature.max_sent_len == runtime["max_sent_len"]


def test_sample_counts_margins_and_degenerate_cells(mygo_pack):
    suite = load_suite("mygo-voice-similarity")
    result = evaluate_suite(suite, load_responses("builtin:mygo-voice-similarity.healthy", suite))
    voice = result["voice_similarity"]
    assert sum(sum(c.values()) for c in voice["cell_sample_counts"].values()) == len(suite.tasks)
    assert all(w["p50_equals_p90"] for w in voice["warnings"] if w["n"] == 1)
    assert any(w["n"] == 1 for w in voice["warnings"])
    margins = [v["margin"] for v in voice["separation"]["actors"].values()]
    assert voice["separation"]["margin_summary"] == pytest.approx(
        dict(n=len(margins), min=min(margins), max=max(margins), mean=sum(margins) / len(margins)))


def test_structured_primary_contrasts_and_real_token_location():
    suite = load_suite("long-context-smoke")
    results = evaluate_suite(suite, load_responses("builtin:long-context-smoke.lost_middle", suite),
                             capabilities="spatiotemporal,long-context-stress")
    def arm(length, position):
        return {"length": length, "position": position}
    prereg = results["suite"]["preregistration"]
    prereg["primary_contrasts"] = {
        "middle_vs_head": {"control_arm": arm("short", "head"), "treatment_arm": arm("short", "middle")},
        "middle_vs_tail": {"control_arm": arm("long", "tail"), "treatment_arm": arm("long", "middle")},
        "long_vs_short": {"control_arm": arm("short", "middle"), "treatment_arm": arm("long", "middle")}}
    paired = paired_families(results)
    assert paired["confounded_joint_contrast"] and paired["primary_contrast"]["degraded"] == 2
    comparisons = paired["primary_contrasts"]
    assert [comparisons[name]["degraded"] for name in prereg["primary_contrasts"]] == [0, 2, 2]
    assert all(not c["confounded_joint_contrast"] for c in comparisons.values())

    row = results["tasks"][0]
    assert measure(row)["key_token_position_fraction"] is None
    def offsets(text):
        spans = [m.span() for m in re.finditer(r"\w+|[^\w\s]", text)]
        return {"input_ids": list(range(len(spans))), "offset_mapping": spans}
    all_text = "".join(m["content"] for m in row["messages"])
    tokenized = offsets(all_text)
    key = row["expect"]["required_claims"][0]["evidence_id"]
    line = parse_evidence_block(row["messages"])["lines"][key]
    start = all_text.index(line)
    hits = [i for i, (a, b) in enumerate(tokenized["offset_mapping"]) if a < start + len(line) and b > start]
    fraction = (hits[0] + hits[-1] + 1) / (2 * len(tokenized["input_ids"]))
    assert measure(row, offsets)["key_token_position_fraction"] == fraction
    words = lambda text: re.findall(r"\w+|[^\w\s]", text)
    assert measure(row, words)["key_token_position_fraction"] == fraction
