"""Rebuild the absolute voice fidelity intervals for Figures 4–5 from the private archive.

At the repository root run `py -X utf8 -m paper.revision.voice_intervals` with NumPy installed.
The optional --archive path is the parent of e2e_v0_2/. Only aggregate statistics are written.
"""

from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path
from random import Random

import numpy as np

from experiments.e2e_v0_2.revision_analysis import DRAWS, EXP, SEED, check, interval, read, rows, valid
from idiolect.evals.voice_similarity import (
    _WEIGHTS,
    baseline_for_actor,
    build_voice_profile,
    profile_options,
    score_actor,
)
from idiolect.packs import active_packs_context, load_pack_dir, register_pack
from idiolect.paths import repo_root, report_dir

SUITES = {"mygo": "mygo-voice-confirm", "voice": "non-ip-voice-confirm"}
BASE = ("minimal_persona", "full_4layer")
ABLATIONS = ("ablate_no_voice", "ablate_no_style_target", "ablate_no_turn_logic")
CARD = "rp_template_strong"


def selected_replies(root):
    """Apply revision_analysis.ledger's generation rule in memory, without writing its private index."""
    selected = {}
    paths = [*root.glob("*/attempt*.jsonl"), root / "phase2_20261210/track_a1_cap2048_control.jsonl"]
    for path in sorted(paths):
        if "pilot" in path.parent.name:
            continue
        for row in rows(path):
            key = row["allocation_id"]
            if "astra" in key or "judge_role" in row or row["suite_id"] not in SUITES.values() or not valid(row):
                continue
            fields = ("track", "suite_id", "task_id", "arm", "model_key")
            check(key == "|".join(row[k] for k in fields), "Voice allocation mismatch")
            selected[key] = row
    replies = defaultdict(dict)
    for row in selected.values():
        group = replies[row["suite_id"], row["model_key"], row["arm"]]
        text = row.get("raw", row.get("reply_clean", "")).strip()
        check(text and row["task_id"] not in group, "Empty or duplicate voice cell")
        group[row["task_id"]] = text
    return replies


def topic_counts(n):
    """One shared draw of topic multiplicities per row, with the original sample in row zero."""
    rng = Random(SEED)
    counts = np.ones((DRAWS + 1, n), dtype=np.int64)
    for row in counts[1:]:
        row[:] = np.bincount(rng.choices(range(n), k=n), minlength=n)
    return counts


def rounded(values, digits):
    """Match the scorer's Python rounding even for binary floats at decimal ties."""
    result = np.round(values, digits)
    scaled = values * (10**digits)
    ties = np.abs(scaled - np.floor(scaled) - 0.5) < 1e-9
    result[ties] = [round(float(x), digits) for x in values[ties]]
    return result


def actor_scores(actor, ref, texts, counts):
    """Recompute the nonlinear distance after pooling each draw's voiced turns."""
    observed = score_actor(actor, [t for t in texts if t], {}, ref)["score"]
    features = observed["drift"]
    check(set(_WEIGHTS) - set(features) == {"signature_tic_rate"}, "Voice features changed")
    gold = np.array([v["gold"] for v in features.values()])
    weights = np.array([_WEIGHTS[k] for k in features])
    continuous = np.array([isinstance(ref["profile"].get(k), dict) for k in features])
    scale = np.array([ref["profile"][k]["sd"] if flag else 0.5 for k, flag in zip(features, continuous, strict=True)])
    # Each single voiced turn contributes an integer count or a binary presence indicator.
    values = np.zeros((len(texts), len(features) + 1), dtype=np.int64)
    options = profile_options(ref)
    for i, text in enumerate(texts):
        if not text:
            continue
        profile = build_voice_profile([text], actor=actor, **options)
        if not profile["n"]:
            continue
        values[i, 0] = 1
        for j, key in enumerate(features, 1):
            field, _, sub = key.partition(".")
            item = profile[field]
            values[i, j] = item[sub or "mean"] if isinstance(item, dict) else item
    totals = counts @ values
    check(np.all(totals[:, 0] > 0), "Empty role profile in a resample")
    means = totals[:, 1:] / totals[:, :1]
    means[:, continuous] = rounded(means[:, continuous], 3)
    errors = np.minimum(np.abs((means - gold) / scale), 4.0)
    distance = np.sqrt((weights * errors**2).sum(axis=1) / weights.sum())
    scores = rounded(np.maximum(0.0, 100 * (1 - distance / 4)), 1)
    check(scores[0] == observed["fidelity"], "Vectorized score differs from score_actor")
    return scores


def panels(pack, common, cards):
    for model in sorted(common):
        for arm in BASE:
            yield model, arm, 60
    if pack == "voice":
        for model in sorted(cards):
            for arm in (*BASE, CARD):
                yield model, arm, 30
    for arm in (*BASE, *ABLATIONS):
        yield "qwen4-max", arm, 24


def compute(root, aggregates):
    replies = selected_replies(root)
    full = [{m for s, m, arm in replies if s == suite and arm == BASE[1]} for suite in SUITES.values()]
    common = set.intersection(*full)
    cards = {m for s, m, arm in replies if s == SUITES["voice"] and arm == CARD}
    check(len(common) == 9 and len(cards) == 6 and cards <= common, "Unexpected model panel")
    result = dict(schema="idiolect.voice-intervals/1", bootstrap_seed=SEED, draws=DRAWS, confidence=0.95)
    counts = {n: topic_counts(n) for n in (24, 30, 60)}
    prompts = {}
    for pack, suite in SUITES.items():
        tasks = read(EXP / f"suites/{suite}.v1.json")["tasks"]
        for task in tasks:
            check(prompts.setdefault(task["family_id"], task["user"]) == task["user"], "Unmatched topic")
        actors = sorted({t["actor"] for t in tasks})
        task_ids = {(t["actor"], t["family_id"]): t["task_id"] for t in tasks}
        check(len(actors) == 5 and len(prompts) == 120 and len(task_ids) == 600, "Incomplete role grid")
        refs = {a: baseline_for_actor(a)[-1] for a in actors}
        result[pack] = {}
        for model, arm, n in panels(pack, common, cards):
            key = f"{model}/{arm}/{n}"
            topics = sorted(t for t in prompts if int(t.rsplit("-", 1)[1]) <= n // 6)
            check(len(topics) == n, "Unexpected topic count")
            group = replies[suite, model, arm]
            diagonal = []
            usable = 0
            for actor in actors:
                texts = [group.get(task_ids[actor, topic]) for topic in topics]
                usable += sum(map(bool, texts))
                diagonal.append(actor_scores(actor, refs[actor], texts, counts[n]))
            missing = {"mygo": 5, "voice": 6}[pack] if key == "minimax-m4/minimal_persona/60" else 0
            check(usable == n * 5 - missing, "Usable voice coverage changed")
            scores = np.mean(diagonal, axis=0)
            point = round(float(scores[0]), 3)
            if arm != BASE[0] and n != 24:
                existing = aggregates[pack][key]
                reference = existing["full"]
                check(usable == existing["n"] and point == reference["fidelity"], "Aggregate mismatch")
                check(np.array_equal(np.array(diagonal)[:, 0], np.diag(reference["matrix"])), "Diagonal mismatch")
            result[pack][key] = dict(fidelity=point, ci=interval(scores[1:].tolist()), n=usable)
    return result


def execute(archive):
    with active_packs_context([]):
        for path in (EXP / "packs/non_ip_personas", repo_root() / "packs/mygo"):
            register_pack(load_pack_dir(path))
        aggregates = read(repo_root() / "paper/revision/aggregates.json")
        result = compute(archive / "e2e_v0_2", aggregates)
    check(len(result["mygo"]) == 23 and len(result["voice"]) == 41, "Incomplete figures")
    output = report_dir() / "b-revision/voice/voice_intervals.json"
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_text(json.dumps(result, indent=2, sort_keys=True, allow_nan=False) + "\n", encoding="utf8")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, default=report_dir())
    print(execute(parser.parse_args().archive))
