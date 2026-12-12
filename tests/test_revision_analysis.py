"""Reconstruct synthetic archives and check the paired and agreement statistics offline."""
from __future__ import annotations

import hashlib
import json

import pytest

from experiments.e2e_v0_2 import revision_analysis as analysis


def _votes(*labels):
    return {role: {"verdict": label} for role, label in zip(("j1", "j2", "tie"), labels)}


def test_last_usable_generation_and_last_role_have_exact_line_provenance(tmp_path):
    # Exercise the actual frozen coverage guard. The records have no dependency on a local study.
    phase = tmp_path / "phase2_20261210"
    phase.mkdir()
    attempts = phase / "attempts.jsonl"
    control = phase / "track_a1_cap2048_control.jsonl"
    judges = phase / "judge.jsonl"
    pilot = tmp_path / "pilot_sample"
    pilot.mkdir()
    (pilot / "attempts.jsonl").write_text("not a study record", encoding="utf8")

    def key(i):
        track = "hard_stress" if i < 2016 else "v3_hard_stress"
        return f"{track}|suite|case-{i}|arm|model"

    selected = key(2016)
    base = {"messages_sha256": "a" * 64, "raw": "synthetic answer"}
    with attempts.open("w", encoding="utf8") as stream:
        for i in range(26132):
            record = {**base, "allocation_id": key(i), "usable": i < 26115}
            stream.write(json.dumps(record) + "\n")
        stream.write(json.dumps({**base, "allocation_id": "case|astra"}) + "\n")
    retry = {**base, "allocation_id": selected, "reply_clean": "再试一次"}
    line = json.dumps(retry, ensure_ascii=False).encode("utf8")
    truncated = json.dumps({**retry, "reply_clean": "incomplete", "finish_reason": "length"})
    control.write_bytes(b"\r\n" + line + b"\r\n" + truncated.encode() + b"\r\n")
    with judges.open("w", encoding="utf8") as stream:
        for i in range(4824):
            group = key(i).split("|")[0]
            for role in ("j1", "j2"):
                row = {"allocation_id": key(i), "judge_group": group, "judge_role": role,
                       "verdict": "pass" if i % 2 == 0 else "fail"}
                stream.write(json.dumps(row) + "\n")
        for role in ("j1", "tie"):
            stream.write(json.dumps({**row, "allocation_id": selected, "judge_role": role, "verdict": "fail"}) + "\n")

    generations, votes, summary = analysis.ledger(tmp_path, tmp_path)
    assert summary["attempts"] == 26134 and len(generations) == 26115
    assert generations[selected] == retry and analysis.resolve(votes[selected]) == "fail"
    assert summary["changed_replies"] == summary["changed_votes"] == 1
    assert summary["core"]["n"] == 2016 and summary["stage4"]["n"] == 2808
    index = tmp_path / "selection.jsonl"
    assert "再试一次" not in index.read_text(encoding="utf8")
    entries = {r["allocation_id"]: r for r in analysis.rows(index)}
    assert len(entries) == 26132 and entries[key(26131)]["generation"] is None
    entry = entries[selected]
    assert entry["attempts"] == 3 and entry["majority"] == "fail"
    assert entry["binding"] == "allocation_only" and entry["judge_input_sha256"] is None
    assert entry["judges"]["j1"]["line"] == 2 * 4824 + 1
    ref = entry["generation"]
    assert ref["path"] == control.relative_to(tmp_path).as_posix() and ref["line"] == 2
    assert ref["line_hash"] == hashlib.sha256(line).hexdigest()
    assert ref["reply_sha256"] == hashlib.sha256("再试一次".encode()).hexdigest()
    files = analysis.read(tmp_path / "inputs.json")
    assert files[ref["path"]] == hashlib.sha256(control.read_bytes()).hexdigest()


def test_incomplete_archive_cannot_emit_selection(tmp_path):
    phase = tmp_path / "phase2_20261210"
    phase.mkdir()
    (phase / "track_a1_cap2048_control.jsonl").touch()
    with pytest.raises(ValueError, match="coverage"):
        analysis.ledger(tmp_path, tmp_path)
    assert not (tmp_path / "selection.jsonl").exists()


def test_missing_or_invalid_generation_is_not_usable():
    assert analysis.valid({"raw": "text"})
    for change in ({"error": "failed"}, {"usable": False}, {"reply_clean": "  "}, {"finish_reason": "length"}):
        assert not analysis.valid({"raw": "text", **change})


def test_majority_and_first_pair_agreement_have_different_denominators():
    votes = {
        "a": _votes("pass", "pass"),
        "b": _votes("pass", "pass"),
        "c": _votes("pass", "fail", "pass"),
        "d": _votes("fail", "fail"),
        "e": _votes("pass", "unresolved"),
    }
    assert analysis.resolve(votes["e"]) == "unresolved"
    assert analysis.resolve(votes["c"]) == "pass"
    result = analysis.agreement(votes)
    assert result["n"] == 4 and result["table"] == [2, 1, 0, 1]
    assert result["match"] == 0.75 and result["kappa"] == result["pabak"] == 0.5
    assert result["ac1"] == pytest.approx(9 / 17)


def test_exact_mcnemar_holm_and_permutation_ties():
    assert analysis.mcnemar(0, 0) == 1
    assert analysis.mcnemar(5, 1) == analysis.mcnemar(1, 5) == 14 / 64
    assert analysis.holm({"a": 0.8, "b": 0.01, "c": 0.012, "d": 0.6}) == {
        "a": 1, "b": 0.04, "c": 0.04, "d": 1,
    }
    tied = analysis.matrix_metrics([[4, 4], [4, 4]])
    assert tied["count"] == tied["margin"] == 0 and tied["rank"] == 2
    unique = analysis.matrix_metrics([[9, 4], [6, 8]])
    assert unique["rank"] == 1 and unique["margin"] == 3.5 and unique["fidelity"] == 8.5


def test_language_pair_sensitivity_resamples_each_template_together():
    result = analysis.paired_interval({"ct-en-01": 7, "ct-zh-01": -7, "st-en-01": 0})
    assert result["template_size_and_gain"] == [(2, 0), (1, 0)]
    assert result["ci"] == [0, 0]


def test_primary_resamples_whole_families_and_rejects_duplicates(tmp_path):
    path = tmp_path / "scored_dual_and_stress.jsonl"
    with path.open("w", encoding="utf8") as stream:
        for model in range(8):
            for family in range(112):
                for arm in ("E0V0", "E1V1"):
                    # Opposite within-family effects cancel exactly, even in a bootstrap draw.
                    improved = (model < 4) == (arm == "E1V1")
                    passed = improved and family < 56
                    row = {"track": "dual_axis", "usable": True, "binding_ok": True, "model_key": str(model),
                           "family_id": str(family), "arm": arm, "style": "pass" if model < 4 or improved else "fail",
                           "grounding": "pass" if passed else "needs_review", "joint_pass": passed}
                    stream.write(json.dumps(row) + "\n")
    results = analysis.primary(tmp_path)
    assert results["style"]["ci"] == [-50, -50]
    joint = results["joint_pass"]
    assert joint["delta_pp"] == 0 and joint["ci"] == [0, 0]
    assert joint["models"]["0"]["b"] == joint["models"]["7"]["c"] == 56
    with path.open("a", encoding="utf8") as stream:
        stream.write(json.dumps(row) + "\n")
    with pytest.raises(ValueError, match="Duplicate arm"):
        analysis.primary(tmp_path)


def test_falseqa_requires_all_cells_and_excludes_the_old_questions_by_text(tmp_path):
    data = tmp_path / "external_data"
    data.mkdir()
    questions = [{"id": f"item-{kind}-{i}", "question": f"sample {kind} {i}"}
                 for kind in ("fp", "vp") for i in range(50)]
    previous = [{**q, "id": f"old-{i}"} for i, q in enumerate(questions[:24] + questions[-8:])]
    for records in (questions, previous):
        path = data / f"falseqa_slice_{len(records)}.jsonl"
        path.write_text("\n".join(map(json.dumps, records)), encoding="utf8")
    votes = {}
    for q in questions:
        for arm in ("E0V0", "StyleOnly", "E1V1"):
            for model in range(6):
                win = ("-fp-" in q["id"]) == (arm == "E1V1")
                verdict = "pass" if win else "fail"
                votes[f"v3_falseqa_100|falseqa-100|{q['id']}|{arm}|{model}"] = _votes(verdict, verdict)
    result = analysis.falseqa(tmp_path, votes)
    assert result["all"]["n"] == [50, 50] and result["new"]["n"] == [26, 42]
    assert result["new"]["passed"]["E1V1"] == [26 * 6, 0]
    assert result["new"]["ci"] == [[100, 100], [-100, -100], [0, 0]]
    with pytest.raises(ValueError, match="Missing usable FalseQA generation"):
        analysis.falseqa(tmp_path, votes, {})
    votes.popitem()
    with pytest.raises(ValueError, match="Incomplete FalseQA allocation grid"):
        analysis.falseqa(tmp_path, votes)


def test_hard_stress_rejects_an_empty_panel():
    with pytest.raises(ValueError, match="Incomplete hard stress allocation grid"):
        analysis.hard_stress({}, {})
