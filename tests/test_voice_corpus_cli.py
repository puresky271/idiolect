"""验证自有语料按角色蒸馏、离线评分与工作台导入所需的报告结构。"""
from __future__ import annotations

import json

import pytest

from idiolect.__main__ import main
from idiolect.evals.voice_similarity import validate_baseline
from idiolect.packs import active_packs_context, resolve_actor


def _write(path, rows):
    path.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")


def _export(source, baseline, *extra):
    return main(["voice", "profile", "--input", str(source), "--baseline-out", str(baseline), *extra])


def _score(probe, baseline, output):
    return main(["voice", "score", "--probe-jsonl", str(probe), "--baseline", str(baseline),
                 "--json", "--output", str(output)])


def test_corpus_to_studio_and_swapped_roles(tmp_path, capsys):
    source, probe = tmp_path / "reference.jsonl", tmp_path / "replies.jsonl"
    baseline, report = tmp_path / "out" / "voices.json", tmp_path / "score.json"
    samples = [{"actor": "巡灯员", "text": s} for s in ("起风了。", "下雨了。", "起雾了。")]
    samples += [{"actor": "信使", "text": s} for s in ("我带着信，你去车站等我好吗？", "我拿着伞，你能替我拎袋子吗？")]
    replies = [{"char": "巡灯员", "reply": "落雪了。"}, {"char": "信使", "reply": "我带了伞，你在车站等我好吗？"}]
    _write(source, samples)
    _write(probe, replies)
    with active_packs_context([]):
        assert _export(source, baseline, "--json") == 0
        entries = json.loads(baseline.read_bytes())
        assert entries == json.loads(capsys.readouterr().out)
        assert set(entries) == {"巡灯员", "信使"}
        assert entries["巡灯员"]["profile"]["n"] == 3
        for actor, entry in entries.items():
            assert entry["schema_version"] == "voice-baseline/v1"
            assert validate_baseline(entry, actor) == entry["profile"]["anchor_density"] > 0
        assert _score(probe, baseline, report) == 0
        result = json.loads(report.read_bytes())["voice_similarity"]
        assert result["separation"]["self_identified_count"] == 2
        matrix = result["separation"]["matrix"]
        assert set(matrix) == set(result["actors"]) == set(entries)
        for actor, row in matrix.items():
            score = result["actors"][actor]["score"]
            assert set(row) == set(entries) and row[actor]["fidelity"] == score["fidelity"]
            assert score["drift"] and result["actors"][actor]["profile"]["n"] == 1
        outputs = baseline.read_text(encoding="utf-8") + report.read_text(encoding="utf-8")
        assert all(row["text"] not in outputs for row in samples)
        assert all(row["reply"] not in outputs for row in replies)
        replies[0]["char"], replies[1]["char"] = replies[1]["char"], replies[0]["char"]
        _write(probe, replies)
        assert _score(probe, baseline, report) == 1
        assert json.loads(report.read_bytes())["voice_similarity"]["separation"]["self_identified_count"] == 0


def test_external_names_ignore_pack_aliases_and_scenes(mygo_pack, tmp_path):
    source, baseline, report = tmp_path / "source.jsonl", tmp_path / "base.json", tmp_path / "report.json"
    _write(source, [{"actor": "Anon", "text": "窗外有雨。", "scene": "schedule"},
                    {"actor": "爱音", "text": "你看，猫在睡觉呢！", "scene": "schedule"}])
    assert _export(source, baseline) == 0
    assert _score(source, baseline, report) == 0
    actors = json.loads(report.read_bytes())["voice_similarity"]["actors"]
    assert set(actors) == {"Anon", "爱音"}
    assert all(not a["scene_distill"] for a in actors.values())
    assert resolve_actor("Anon") == (mygo_pack, "爱音")
    _write(source, [{"actor": "灯", "text": "雨停了。"}])
    assert _score(source, baseline, report) == 2


@pytest.mark.parametrize("row", [
    {"text": " "}, {"text": "……"}, {"text": None}, {"actor": "  "},
    {"synthetic": "dry_run"}, {"dry_run": True}, {"present": False}, {"error": "offline"},
    {"raw": " ", "reply": "有伞。"}, {"reply_raw": "有伞。", "reply": ""},
])
def test_bad_reference_does_not_replace_baseline(tmp_path, row):
    source, baseline = tmp_path / "in.jsonl", tmp_path / "base.json"
    baseline.write_text("previous")
    _write(source, [{"actor": "A", "text": "有雨。"}, {"actor": "B", "text": "带伞。"} | row])
    assert _export(source, baseline) == 2
    assert baseline.read_text() == "previous"


@pytest.mark.parametrize(("change", "status"), [
    ({"text": " "}, "empty"), ({"error": "offline"}, "error"),
    ({"synthetic": "dry_run"}, "missing"), ({"dry_run": True}, "missing"), ({"present": False}, "missing"),
])
def test_bad_probe_record_blocks_entire_batch(tmp_path, change, status):
    source, baseline, report = tmp_path / "in.jsonl", tmp_path / "base.json", tmp_path / "report.json"
    _write(source, [{"actor": "A", "text": "有雨。"}])
    assert _export(source, baseline) == 0
    _write(source, [{"actor": "A", "text": "带伞。"}, {"actor": "A", "text": "起风。"} | change])
    assert _score(source, baseline, report) == 1
    result = json.loads(report.read_bytes())
    assert result["gate"]["verdict"] == "FAIL"
    assert {c["status"] for c in result["voice_similarity"]["checks"]} == {status}


def test_ref_and_input_guards(tmp_path, capsys):
    source, baseline = tmp_path / "in.jsonl", tmp_path / "base.json"
    _write(source, [])
    assert _export(source, baseline) == 2
    _write(source, [{"text": "See you soon."}])
    original = source.read_bytes()
    assert _export(source, baseline, "--actor", "A") == 2
    assert "--anchor-ref" in capsys.readouterr().err
    for value in ("0", "-1", "inf", "nan"):
        assert _export(source, baseline, "--actor", "A", "--anchor-ref", value) == 2
    assert not baseline.exists()
    options = ("--actor", "A", "--anchor-ref", "1.75")
    assert _export(source, source, *options) == 2
    assert source.read_bytes() == original
    assert _export(source, baseline, *options) == 0
    entries = json.loads(baseline.read_bytes())
    assert entries["A"]["anchor_ref"] == 1.75
    _write(source, [{"actor": "A", "text": "Hello!"}])
    for dest in (source, baseline):
        before = dest.read_bytes()
        assert _score(source, baseline, dest) == 2
        assert dest.read_bytes() == before
    del entries["A"]["anchor_ref"]
    baseline.write_text(json.dumps(entries))
    assert _score(source, baseline, tmp_path / "score.json") == 2
    assert "anchor_ref" in capsys.readouterr().err
