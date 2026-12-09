"""Exercise bilingual register, outbound extraction and context selection contracts."""
import hashlib
import json

import pytest

from idiolect import pragmatics, tone
from idiolect.__main__ import main
from idiolect.response_boundary import (
    enforce_response_boundary, segment_lossless, strip_invisible_watermarks, strip_protocol_and_thinking,
)
from idiolect.schemas import list_schemas, load_schema
from idiolect.workspace import compute_dynamic_window_budget, select_facts


@pytest.mark.parametrize(("rule", "examples"), [
    ("presence_declaration", ["我在。", "我会一直在这里陪着你。", "I'm always here for you.",
                              "I will always be right here by your side.", "You don't have to carry this alone."]),
    ("meta_comment", ["这个词，说得太好了。", "别以为这样就能混过去。", "That's such a thoughtful question.",
                      "What a meaningful thing to say.", "Thank you for sharing those words."]),
    ("mind_reading", ["你其实是在逃避。", "What you're really feeling is fear.", "Deep down you know the answer.",
                      "You're secretly trying to avoid failure."]),
    ("aphorism", ["你扛一半，我扛一半。", "It's not about fear, it's about trust.",
                  "It isn’t just hope — it’s courage.", "Half hope, half courage."]),
    ("customer_service", ["我完全理解你的感受。", "I completely understand how you feel.",
                          "Please don't hesitate to reach out.", "Is there anything else I can help you with?",
                          "Rest assured, we care."]),
    ("ungrounded_sensory_claim", ["我看到你穿的外套了。", "I can see you looking tired.",
                                  "Looking at your face right now, you seem tired."]),
])
def test_bilingual_register(rule, examples):
    for sentence in examples:
        assert set(pragmatics.detect(sentence)) == {rule}, sentence


@pytest.mark.parametrize("text", [
    "What are you really hoping to find?", "你真正想要的是什么？", "你心里是在担心明天交不出这份作业吗？",
    "我在整理档案。", "你穿哪件外套？", "I am here to repair the radio.", "I'm always here for you at the lab.",
    "我看到你的邮件了。", "I can see you updated the file.", "In the photo I can see you looking tired.",
    "照片里我看到你穿着蓝色外套。", "Half a cup of rice, half a cup of oats.",
])
def test_register_negative_controls(text):
    assert pragmatics.detect(text) == {}


def test_presence_configuration_and_scope(mygo_pack):
    assert not pragmatics.detect("我在。", actor="灯")
    assert not pragmatics.detect("我在，弦。", actor="乐奈")
    assert pragmatics.detect("我在。", actor="灯", config=pragmatics.PragmaticsConfig())
    config = pragmatics.PragmaticsConfig(("here",), ("I am by your side",), locale="en")
    assert not pragmatics.detect("我在。", config=config)
    assert not pragmatics.detect("I am by your side.", config=config)
    assert "presence_declaration" in pragmatics.detect("I'm here for you. The lab opens tomorrow.")
    assert set(tone.detect("我看到你穿的外套了。")) == {"visual_claim"}
    assert tone.tone_rules("我看到你穿的外套了。") == ["visual_claim"]


def test_pack_vocabulary_changes_the_verdict(monkeypatch, mygo_pack):
    line = "I'm always here for you, no matter what."
    assert pragmatics.detect(line, actor="乐奈")
    monkeypatch.setattr(mygo_pack, "concrete_lexicon", lambda actor: ("matter",))
    assert not pragmatics.detect(line, actor="乐奈")
    config = pragmatics.PragmaticsConfig(("archive",), (), "en")
    assert not pragmatics.detect("It's not about the archive, it's about the index.", config=config)


def test_watermarks_and_emoji():
    emoji = "👩🏽‍💻👨‍👩‍👧‍👦❤️‍🔥🏳️‍🌈"
    noise = "\u200b\u200c\u2060\u2061\u2062\u2063\u2064\ufeff\u00ad\u180e"
    assert strip_invisible_watermarks(noise + "a‍b‍" + emoji + "‍x") == ("ab" + emoji + "x", len(noise) + 3)


@pytest.mark.parametrize("wrapper", [
    "<think>{}</think>", "<thinking>{}</thinking>", "<analysis>{}</analysis>", "<reasoning>{}</reasoning>",
    "<think><think>{}</think>still private</think>", "<tool_calls><invoke>{}</invoke></tool_calls>",
    "<function_calls>{}</function_calls>", "<invoke name='reader'>{}</invoke>",
    "<|DSML|function_calls><|DSML|invoke name='f'>{}</|DSML|invoke></|DSML|function_calls>",
    "<turn-execution-packet>{}</turn-execution-packet>", "<memory-context>{}</memory-context>",
    "<|begin_of_thought|>{}<|end_of_thought|>",
    "<evidence-context>{}</evidence-context>", '<part id="1">{}</part>', "⌊{}⌋",
])
def test_private_payload_is_removed(wrapper):
    leak = wrapper.format("hidden_47")
    raw = leak + "Visible."
    audit = enforce_response_boundary(raw)
    assert audit["clean_text"] == "Visible." and audit["verdict"] == "extracted"
    assert audit["raw_sha256"] == hashlib.sha256(raw.encode()).hexdigest() and audit["raw_chars"] == len(raw)
    assert audit["clean_sha256"] == hashlib.sha256(b"Visible.").hexdigest() and audit["clean_chars"] == 8
    assert "hidden_47" not in json.dumps(audit) and audit["stripped_kinds"]
    assert enforce_response_boundary(leak)["verdict"] == "rejected"


def test_protected_spans_and_protocol_residue():
    code = chr(96)
    protected = (code * 3 + "py\n<think>example</think>\u200b\n" + code * 3 + "\n"
                 + code + "<invoke>example</invoke>" + code + " https://example.org/a\u200b?b=2 "
                 "[sticker:<analysis>x</analysis>] [motion:jump\u2061]")
    raw = "]} <|begin_of_sentence|><think>private</think>" + protected
    assert strip_protocol_and_thinking(raw)[0] == protected
    audit = enforce_response_boundary(raw)
    assert audit["clean_text"] == protected and audit["watermarks_stripped"] == 0
    assert enforce_response_boundary(protected)["verdict"] == "pass"
    assert enforce_response_boundary("<think>never closed")["verdict"] == "rejected"
    assert enforce_response_boundary("a\u200db", strip_watermarks=False)["clean_text"] == "a\u200db"
    assert enforce_response_boundary("<analysis>x</analysis>", strip_thinking=False)["verdict"] == "pass"


def test_segmentation_and_limits():
    text = 'One. “Two! Three?” Four. 五。六！'
    parts = segment_lossless(text, max_segments=8)
    assert "".join(parts) == text and [p.strip() for p in parts] == ["One.", "“Two! Three?”", "Four.", "五。", "六！"]
    assert segment_lossless("Longer。短。小。", max_segments=2) == ["Longer。", "短。小。"]
    long = enforce_response_boundary("abcdefgh", max_chars=2, max_segments=2)
    assert "".join(long["segments"]) == long["clean_text"] and len(long["segments"]) <= 2
    assert long["lossless_verified"] and long["exceeded_hard_max"]
    assert enforce_response_boundary("okay")["verdict"] == "pass"


def test_closed_literals_do_not_hide_subsequent_protocol():
    fence = chr(96) * 3
    for body in (f"{fence}py\r\nprint(1)\r\n{fence}", f"{fence}inline{fence}", "~~~py\npass\n~~~"):
        raw = body + "\r\n<think>private</think>Visible."
        assert enforce_response_boundary(raw)["clean_text"] == body + "\r\nVisible."
    assert strip_protocol_and_thinking("] } ] fine")[0] == "fine"


def test_boundary_cli_and_schema(tmp_path, capsys):
    assert "response-boundary.v1.schema.json" in list_schemas()
    schema = load_schema("response-boundary/v1")
    sample = enforce_response_boundary("visible")
    assert set(schema["required"]) == set(sample)
    path = tmp_path / "input.txt"
    raw = b"<think>secret</think>visible\r\nline"
    path.write_bytes(raw)
    assert main(["contract", "boundary", str(path)]) == 0
    report = json.loads(capsys.readouterr().out)
    assert report["clean_text"] == "visible\r\nline" and report["raw_sha256"] == hashlib.sha256(raw).hexdigest()
    assert main(["contract", "boundary", "<analysis>secret</analysis>"]) == 1
    assert json.loads(capsys.readouterr().out)["verdict"] == "rejected"


def test_canonical_priority_and_trace():
    records = [
        {"id": "old", "text": "archive red", "channel": "memory_recall", "canonical_key": "box", "created_at_ms": 99},
        {"id": "new", "text": "archive blue", "kind": "correction", "canonical_key": "box"},
        {"id": "weak", "text": "unrelated"},
        {"id": "extra", "text": "archive index"},
    ]
    trace = {}
    assert [r["text"] for r in select_facts("archive", records, max_records=1, trace=trace)] == ["archive blue"]
    counts = ("candidate_count", "selected_count", "canonical_duplicate_count",
              "budget_dropped_count", "fatigue_decayed_count", "fatigue_cooled_count")
    assert [trace[k] for k in counts] == [4, 1, 1, 1, 0, 0]
    assert {r["id"]: r["status"] for r in trace["facts"]} == {
        "old": "canonical_dedup", "new": "selected", "weak": "below_threshold", "extra": "budget_dropped"}
    for r in trace["facts"]:
        assert {"score", "fatigue_multiplier", "canonical_key"} <= r.keys()
    records[0]["created_at_ms"] = 1
    records[1].update(kind="fact", created_at_ms=2)
    assert select_facts("archive", records[:2], injection_ledger={"new": {"seen": 5}}) == []


def test_fatigue_and_exemptions():
    row = {"id": "k", "text": "archive label"}
    base = select_facts("archive", [row])
    trace = {}
    selected = select_facts("archive", [row], injection_ledger={"k": {"seen": 3}}, trace=trace)
    assert selected[0]["score"] == round(base[0]["score"] * .65, 3)
    assert trace["fatigue_decayed_count"] == 1 and trace["facts"][0]["fatigue_multiplier"] == .65
    ledger = {"k": {"seen": 5}}
    assert select_facts("archive", [row], injection_ledger=ledger, trace=trace) == []
    assert trace["fatigue_cooled_count"] == 1 and trace["facts"][0]["status"] == "fatigue_cooled"
    for kwargs in ({"topic_reopen": True}, {"explicit_recall": True}, {"fatigue_enabled": False},
                   {"consumption_shadow": {"k": {"consumed": 1}}}):
        assert select_facts("archive", [row], injection_ledger=ledger, **kwargs) == base
    for overrides in ({"pinned": True}, {"kind": "correction"}, {"fatigue_exempt": True}):
        assert select_facts("archive", [row | overrides], injection_ledger=ledger)
    assert select_facts("archive label", [row], injection_ledger={"k": {"seen": 20}}, trace=trace)
    assert trace["facts"][0]["fatigue_multiplier"] == .65 ** 6


def test_blank_and_punctuation_candidates_keep_the_legacy_filter():
    trace = {}
    assert select_facts("--", [{"text": "--"}, {"id": "blank", "text": " "}], trace=trace) == []
    assert trace["candidate_count"] == 2
    assert [r["status"] for r in trace["facts"]] == ["below_threshold", "below_threshold"]


def test_window_density_and_hysteresis():
    def history(size):
        return [{"role": "assistant", "content": "x" * size}] * 6

    off = compute_dynamic_window_budget(history(3), enabled=False, high_density=True, prev_factor=2.3)
    assert (off["enabled"], off["factor"], off["max_messages"], off["max_chars"]) == (False, 1.0, 14, 6000)
    sizes = [compute_dynamic_window_budget(history(n)) for n in (100, 90, 60, 24)]
    assert [s["factor"] for s in sizes] == pytest.approx([1, 1.2, 1.8, 2.8])
    assert sizes[-1]["max_messages"] == 36 and sizes[-1]["max_chars"] <= 9000
    assert compute_dynamic_window_budget(history(100), prev_factor=2.0)["factor"] == pytest.approx(1.8)
    assert compute_dynamic_window_budget(history(24), short_ack=True, prev_factor=1.4)["factor"] == 1.4
    assert compute_dynamic_window_budget(history(100), high_density=True)["factor"] > 1.0
    assert compute_dynamic_window_budget(history(100), topic_shift=True)["factor"] < 1.0
