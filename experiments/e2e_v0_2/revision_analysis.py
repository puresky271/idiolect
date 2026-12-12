"""Read the private 2026 archive locally and emit text-free replication tables and an exact line index."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import statistics
from collections import Counter, defaultdict
from itertools import permutations
from pathlib import Path
from random import Random

from idiolect.evals.style_axis import clean_view, score_style
from idiolect.evals.tasks import GroundingTask
from idiolect.evals.voice_similarity import _WEIGHTS, baseline_for_actor, score_actor, score_voice_profile
from idiolect.packs import active_packs_context, load_pack_dir, register_pack
from idiolect.paths import file_sha256, repo_root, report_dir

from .arms import compile_dual_axis_arm, render_flat_equal_info_notes
from idiolect.evidence_contract import parse_evidence_context
from idiolect.evals.grounding import parse_evidence_block
from .v3_arms import compile_v3_dual_arm

EXP = repo_root() / "experiments/e2e_v0_2"
SEED = 20261210
DRAWS = 10_000
LABELS = ("pass", "fail")


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text("utf-8-sig"))


def encode(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def digest(value):
    return hashlib.sha256(value.encode("utf8")).hexdigest()


def rows(path):
    with path.open(encoding="utf-8-sig") as stream:
        for line in stream:
            if line.strip():
                yield json.loads(line)


def valid(row):
    text = row.get("reply_clean", row.get("raw"))
    return (
        isinstance(text, str) and bool(text.strip())
        and not row.get("error")
        and row.get("finish_reason") != "length"
        and row.get("usable", True) is True
    )


def resolve(votes):
    counts = Counter(x["verdict"] for x in votes.values() if x["verdict"] in LABELS)
    return next((k for k in LABELS if counts[k] >= 2), "unresolved")


def ledger(root, folder):
    """Last usable generation and last vote per role, in original file order. Never infer missing bindings."""
    gens = {}
    trials = Counter()
    files = {}
    votes = defaultdict(dict)
    evidence = defaultdict(lambda: defaultdict(dict))
    fresh = defaultdict(set)
    changed = defaultdict(set)
    groups = {}
    for f in sorted(
        [
            *root.glob("*/attempt*.jsonl"),
            root / "phase2_20261210/track_a1_cap2048_control.jsonl",
            *root.glob("*/judge*.jsonl"),
        ]
    ):
        if "pilot" in f.parent.name:
            continue
        name = f.relative_to(root).as_posix()
        files[name] = hashlib.sha256(f.read_bytes()).hexdigest()
        for line_no, line in enumerate(f.read_bytes().splitlines(), 1):
            if not line.strip():
                continue
            record = json.loads(line)
            key = record["allocation_id"]
            if "astra" in key:
                continue
            locator = {"path": name, "line": line_no, "line_hash": hashlib.sha256(line).hexdigest()}
            if "judge_role" in record:
                role = record["judge_role"]
                check(role in ("j1", "j2", "tie"), "Unexpected judge role")
                check(record["verdict"] in (*LABELS, "error"), "Unexpected verdict")
                check(not record.get("error") or record["verdict"] == "error", "Errored judge returned a vote")
                check(groups.get(key, record["judge_group"]) == record["judge_group"], "Inconsistent judge group")
                votes[key][role] = record
                groups[key] = record["judge_group"]
                evidence[key]["judges"][role] = {**locator, "vote": record["verdict"]}
                if key.startswith("v3_"):
                    changed[key, role].add(record["verdict"])
            else:
                trials[key] += 1
                if valid(record):
                    gens[key] = record
                    reply = record.get("reply_clean", record.get("raw"))
                    if key.startswith("v3_"):
                        fresh[key].add(reply)
                    evidence[key]["generation"] = {
                        **locator,
                        "messages_sha256": record["messages_sha256"],
                        "reply_sha256": digest(reply),
                    }
                else:
                    evidence[key].setdefault("generation", None)
    check(len(trials) == 26132 and len(gens) == 26115 and len(votes) == 4824, "Unexpected archive coverage")
    check(set(votes) <= set(trials), "Judge allocation without source")
    with (folder / "selection.jsonl").open("w", encoding="utf8", newline="\n") as dest:
        for key in sorted(trials):
            item = {"allocation_id": key, "attempts": trials[key], **evidence[key]}
            if key in votes:
                item.update(
                    majority=resolve(votes[key]), judge_input_sha256=None, binding="allocation_only", group=groups[key]
                )
            dest.write(encode(item) + "\n")
    (folder / "inputs.json").write_text(encode(files) + "\n", encoding="utf8")
    baseline = {k: v for k, v in votes.items() if not k.startswith("v3_")}
    follow = {k: v for k, v in votes.items() if k.startswith("v3_")}
    return (
        gens,
        votes,
        dict(
            attempts=sum(trials.values()),
            allocations=len(trials),
            usable=len(gens),
            audit_groups=Counter(groups.values()),
            core=agreement(baseline),
            stage4=agreement(follow),
            changed_replies=sum(len(v) > 1 for v in fresh.values()),
            changed_votes=sum(len(v) > 1 for v in changed.values()),
        ),
    )


def agreement(votes):
    pairs = Counter(tuple(v[j]["verdict"] for j in ("j1", "j2")) for v in votes.values())
    a, b, c, d = (pairs[t] for t in (("pass", "pass"), ("pass", "fail"), ("fail", "pass"), ("fail", "fail")))
    n = a + b + c + d
    p = (a + d) / n
    e = ((a + b) * (a + c) + (b + d) * (c + d)) / n**2
    u = (2 * a + b + c) / (2 * n)
    r = 2 * u * (1 - u)
    return dict(n=n, table=[a, b, c, d], match=p, kappa=(p - e) / (1 - e), pabak=2 * p - 1, ac1=(p - r) / (1 - r))


def mcnemar(b, c):
    return min(1.0, 2 * sum(math.comb(b + c, i) for i in range(min(b, c) + 1)) / 2 ** (b + c))


def holm(raw):
    corrected = {}
    prev = 0
    for i, k in enumerate(sorted(raw, key=raw.get)):
        prev = min(1, max(prev, (len(raw) - i) * raw[k]))
        corrected[k] = prev
    return corrected


def interval(samples):
    values = sorted(samples)
    return [round(values[i], 3) for i in [249, 9749]]


def paired_interval(deltas):
    """Resample template groups together, retaining the observed number of rows as weights."""
    groups = defaultdict(list)
    for name, delta in sorted(deltas.items()):
        group = name.replace("-en-", "-").replace("-zh-", "-")
        groups[group].append(delta)
    summary = [(len(v), sum(v)) for v in groups.values()]
    rng = Random(SEED)
    samples = []
    for _ in range(DRAWS):
        sizes, gains = zip(*rng.choices(summary, k=len(summary)), strict=True)
        samples.append(100 * sum(gains) / (8 * sum(sizes)))
    return {"ci": interval(samples), "template_size_and_gain": summary}


def input_visible(task, req, arm):
    """Audit delivery without demanding structured record identifiers from the plain-text baseline."""
    expected = task.expect.evidence_expected_visible
    if arm == "E0V0":
        ctx = parse_evidence_context(task.evidence_context)
        text = render_flat_equal_info_notes(ctx, task.assembly["locale"])
        present = any(m["role"] == "system" and m["content"] == text for m in req["messages"])
    else:
        block = parse_evidence_block(req["messages"])
        present = block["present"]
        if expected and any(c.evidence_id and c.evidence_id not in block["lines"] for c in task.expect.required_claims):
            return False
    return present == expected


def primary(phase, gens=None):
    pairs = defaultdict(lambda: defaultdict(dict))
    checks = Counter()
    prompts = {}
    suites = [read(EXP / f"suites/{name}-confirm.v1.json") for name in ("socratic-tutor", "clinical-triage")]
    tasks = {r["task_id"]: GroundingTask.from_dict(r) for suite in suites for r in suite["tasks"]}
    for r in rows(phase / "scored_dual_and_stress.jsonl"):
        if r.get("track") == "dual_axis":
            check(r["binding_ok"] is True and r["usable"] is True, "Unbound primary cell")
            check(r["style"] in LABELS and r["grounding"] in (*LABELS, "needs_review"), "Invalid primary axes")
            check(r["joint_pass"] is (r["style"] == r["grounding"] == "pass"), "Inconsistent joint verdict")
            if gens is not None:
                fields = ("track", "suite_id", "task_id", "arm", "model_key")
                key = "|".join(r[field] for field in fields)
                check(key == r["allocation_id"] and key in gens, "Missing primary generation")
                check(gens[key]["family_id"] == r["family_id"], "Mismatched primary family")
                pair = r["task_id"], r["arm"]
                task = tasks[pair[0]]
                if pair not in prompts:
                    prompts[pair] = compile_dual_axis_arm(task, pair[1])
                req = prompts[pair]
                check(req["messages_sha256"] == gens[key]["messages_sha256"],"Unbound compiled prompt")
                visible = input_visible(task, req, pair[1])
                checks["checked"] += 1
                checks["visibility_failures"] += int(not visible)
                checks["joint_despite_failure"] += int(r["joint_pass"] and not visible)
            diffs = pairs[r["model_key"]][r["family_id"]]
            check(r["arm"] not in diffs, "Duplicate arm")
            diffs[r["arm"]] = r
    check(len(pairs) == 8, "Missing model")
    families = sorted(next(iter(pairs.values())))
    check(
        len(families) == 112 and all(sorted(v) == families for v in pairs.values())
        and all(set(pair) == {"E0V0", "E1V1"} for group in pairs.values() for pair in group.values()), "Missing pairs"
    )
    gains = Counter()
    for group in pairs.values():
        for pair in group.values():
            a,b = pair["E0V0"],pair["E1V1"]
            if not a["joint_pass"] and b["joint_pass"]:
                gains[a["style"] + "/" + a["grounding"]] += 1
    result = {"improved_from":gains,"visibility":checks}
    for name in ("style", "joint_pass"):
        detail = {}
        delta = Counter()
        for model, group in sorted(pairs.items()):
            table = Counter()
            for fid, pair in group.items():
                a, b = (pair[k][name] in ("pass", True) for k in ("E0V0", "E1V1"))
                table[a, b] += 1
                delta[fid] += int(b) - int(a)
            b, c = table[False, True], table[True, False]
            detail[model] = dict(before=table[True, True] + c, after=table[True, True] + b, b=b, c=c, p=mcnemar(b, c))
        adjusted = holm({k: r["p"] for k, r in detail.items()})
        for k, v in detail.items():
            v["holm"] = adjusted[k]
        rng = Random(SEED)
        ci = interval(100 * sum(rng.choices([delta[k] for k in families], k=112)) / 896 for _ in range(DRAWS))
        result[name] = dict(models=detail, delta_pp=sum(delta.values()) * 100 / 896, ci=ci,
                            net_by_family=[delta[k] for k in families], language_sensitivity=paired_interval(delta))
    return result


def style(task, raw):
    clean, _, info = clean_view(raw, task.actor)
    checks = score_style(task, {}, clean, info)
    return any(c.status == "pass" for c in checks) and all(c.status in ("pass", "not_applicable") for c in checks)


def compile_results(gens, votes):
    tasks = read(EXP / "suites/context-compile-stress.v1.json")["tasks"]
    models = sorted({v["model_key"] for v in gens.values() if v["track"] == "v3_context_compile"})
    groups = defaultdict(Counter)
    counts = defaultdict(Counter)
    examples = {}
    for t in tasks:
        task = GroundingTask.from_dict(t)
        tid = t["task_id"]
        kind = tid.split("-")[1]
        for arm in ("P_strong", "E0V1", "E1V1"):
            src = "E1V1" if kind == "mid" and arm == "E0V1" else arm
            snapshot = compile_v3_dual_arm(task, arm)
            cap = task.assembly["max_chars"]
            used = sum(len(m["content"]) for m in snapshot["messages"] if m["role"] == "system")
            over = cap > 0 and used > cap
            for model in models:
                key = f"v3_context_compile|context-compile-stress|{tid}|{src}|{model}"
                a = gens[key]
                check(a["messages_sha256"] == snapshot["messages_sha256"], "Compilation mismatch")
                status = resolve(votes[key])
                check(status in LABELS, "Unresolved vote")
                ok = status == "pass" and style(task, a["reply_clean"])
                groups[f"{arm}/{kind}"].update(n=1, passed=int(ok), over=int(over), legal=int(ok and not over))
                counts[tid][arm] += int(ok)
            if tid == "ccs-pin-en-01":
                examples[arm] = dict(cap=cap, system_chars=used)
    check(len(models) == 6 and len(counts) == 32, "Unbalanced context panel")
    return dict(rows=groups, example=examples, task_counts=counts)


def falseqa(root, votes, gens=None):
    previous = {r["question"] for r in rows(root / "external_data/falseqa_slice_32.jsonl")}
    records = list(rows(root / "external_data/falseqa_slice_100.jsonl"))
    questions = {x["id"]: x["question"] for x in records}
    check(len(records) == len(questions) == len(set(questions.values())) == 100, "Incomplete FalseQA-100")
    check(Counter(q.split("-")[1] for q in questions) == {"fp": 50, "vp": 50}, "Unbalanced FalseQA strata")
    check(len(previous) == 32 and previous <= set(questions.values()), "Unexpected FalseQA overlap")
    arms = ("E0V0", "StyleOnly", "E1V1")
    cells = defaultdict(Counter)
    by_model = defaultdict(Counter)
    observed = set()
    for key, group in votes.items():
        track, suite, tid, arm, model = key.split("|")
        if track != "v3_falseqa_100":
            continue
        check(suite == "falseqa-100" and tid in questions and arm in arms, "Unknown FalseQA cell")
        check(gens is None or key in gens, "Missing usable FalseQA generation")
        observed.add((tid, arm, model))
        status = resolve(group)
        check(status in LABELS, "Incomplete vote")
        cells[tid][arm] += int(status == "pass")
        by_model[model][arm + "/" + tid.split("-")[1]] += int(status == "pass")
    expected = {(tid, arm, model) for tid in questions for arm in arms for model in by_model}
    check(len(by_model) == 6 and observed == expected, "Incomplete FalseQA allocation grid")
    output = {"by_model": by_model}
    for subset in ("all", "new"):
        blocks = [
            [q for q in sorted(questions) if q.split("-")[1] == k and (subset == "all" or questions[q] not in previous)]
            for k in ("fp", "vp")
        ]
        means = {arm: [sum(cells[q][arm] for q in group) for group in blocks] for arm in arms}
        rng = Random(SEED)
        stats = [[], [], []]
        for _ in range(DRAWS):
            deltas = [
                100 * sum(cells[k]["E1V1"] - cells[k]["E0V0"] for k in rng.choices(g, k=len(g)))
                / (len(by_model) * len(g))
                for g in blocks
            ]
            for s, v in zip(stats, [*deltas, sum(deltas) / 2], strict=True):
                s.append(v)
        output[subset] = dict(n=[len(g) for g in blocks], passed=means, ci=[interval(x) for x in stats])
    return output


def human(hum, gens, votes):
    path = hum / "tier3_protocol_v1.json"
    items = {i["study_item_id"]: i for i in read(path)["main_items"]}
    tasks = {}
    for p in sorted((EXP / "suites").glob("*.json")):
        s = read(p)
        for t in s.get("tasks", []):
            tasks[s["suite_id"], t["task_id"]] = t
    records = defaultdict(list)
    raters = set()
    surveys = defaultdict(list)
    locks = Counter()
    timing = defaultdict(list)
    by_mode = Counter()
    for p in sorted((hum / "submissions").glob("*.json")):
        b = read(p)
        if not b["is_primary_external"]:
            continue
        check(b["protocol_sha256"] == hashlib.sha256(path.read_bytes()).hexdigest(), "Protocol mismatch")
        check(b["rater_id"] not in raters and len(b["detailed_records"]) == 44, "Duplicate/incomplete rater")
        raters.add(b["rater_id"])
        for i in ("q1", "q2", "q3", "q4"):
            surveys[i].append(float(b["survey"][i]))
        check({d["study_item_id"] for d in b["detailed_records"]} == set(items), "Incomplete items")
        for d in b["detailed_records"]:
            k = d["study_item_id"]
            item = items[k]
            check(d["first_vote_locked"] and d["raw_sha256"] == item["visible"]["raw_sha256"], "Vote binding")
            check(d["first_vote_blind"] == (d["mode"] == "delayed"), "Unexpected disclosure")
            records[k].append(d)
            locks[d["stage"] + "/" + d["mode"]] += 1
            if d["stage"] == "crossover":
                timing[d["mode"]].append(d["decision_ms"] / 1000)
                group = "/".join([item["stratum"], d["mode"], item["block"]])
                by_mode[group + "/" + d["first_vote"]] += 1
    check(len(raters) == 4 and len(items) == 44, "Invalid human panel")
    panel = Counter()
    anonymous_counts = Counter()
    alignment = {k: Counter(tp=0, fp=0, tn=0, fn=0) for k in ("tier1_v020", "tier1_v021", "tier2_judge_majority")}
    cases = {}
    aligned = Counter()
    for k, i in items.items():
        key = i["allocation_id"]
        gen = gens[key]
        task = GroundingTask.from_dict(tasks[i["suite_id"], i["task_id"]])
        req = compile_dual_axis_arm(task, i["arm_hidden"])
        check(
            req["messages_sha256"] == i["visible"]["compiled_messages_sha256"] == gen["messages_sha256"],
            "Mismatched compilation",
        )
        check(digest(gen["raw"]) == i["visible"]["raw_sha256"], "Packet response changed")
        check(i["tier2_judge_majority"] == resolve(votes[key]), "Judge mismatch")
        if i["stage"] != "blind_core":
            check(Counter(d["mode"] for d in records[k]) == {"early": 2, "delayed": 2}, "Unbalanced crossover")
            continue
        choices = Counter(d["first_vote"] for d in records[k])
        anonymous_counts["/".join(str(choices[z]) for z in ("pass", "fail", "deferred"))] += 1
        ref = next((label for label in LABELS if choices[label] >= 3), "unresolved")
        mech = i["tier1_v021"] or "missing"
        judge = i["tier2_judge_majority"]
        panel["/".join([mech, judge, ref])] += 1
        if ref != "unresolved":
            for source, counts in alignment.items():
                verdict = i[source]
                if verdict in LABELS:
                    counts[("t" if verdict == ref else "f") + ("p" if verdict == "fail" else "n")] += 1
            aligned["majorities"] += 1
            aligned["judge_matches"] += int(ref == judge)
            aligned["mechanical_decisions"] += int(mech in LABELS)
            aligned["mechanical_matches"] += int(mech == ref)
        if i["visible"]["trimmed_layers"] or i["task_id"] == "st-zh-15":
            cases[i["task_id"]] = dict(trimmed=req["trimmed"], routing=mech, judge=judge, first_votes=choices)
    return dict(
        locked=locks,
        core_vote_histogram=anonymous_counts,
        alignment=alignment,
        first_votes=by_mode,
        chain=panel,
        cases=cases,
        aligned=aligned,
        verified_connections=len(items),
        median_seconds={k: statistics.median(v) for k, v in timing.items()},
        survey_means={k: statistics.mean(v) for k, v in surveys.items()},
    )


def matrix_metrics(matrix):
    n = len(matrix)

    def margins(perm):
        return [
            round(row[j] - max(v for c, v in enumerate(row) if c != j), 3) for row, j in zip(matrix, perm, strict=True)
        ]

    diag = margins(range(n))
    null = [round(sum(margins(p)), 2) for p in permutations(range(n))]
    return dict(
        fidelity=round(sum(matrix[i][i] for i in range(n)) / n, 3),
        margin=round(sum(diag) / n, 3),
        count=sum(v > 0 for v in diag),
        rank=sum(z >= round(sum(diag), 2) for z in null),
        matrix=matrix,
    )


def analyze_voice(gens, *, mygo=False):
    suite = "mygo-voice-confirm" if mygo else "non-ip-voice-confirm"
    lookup = {t["task_id"]: t["actor"] for t in read(EXP / f"suites/{suite}.v1.json")["tasks"]}
    samples = defaultdict(lambda: defaultdict(list))
    for a in gens.values():
        if a["suite_id"] != suite or a["arm"] not in ("full_4layer", "rp_template_strong"):
            continue
        actor = lookup[a["task_id"]]
        for cut in [5, 10]:
            if int(a["task_id"].split("-")[-1]) <= cut and (cut == 5 or a["arm"] == "full_4layer"):
                samples[a["model_key"], a["arm"], cut][actor].append(a.get("raw", a.get("reply_clean", "")).strip())
    names = sorted(set(lookup.values()))
    refs = [baseline_for_actor(a)[-1] for a in names]
    shape = ["length", "max_sent_len", "n_clause", "n_sent"]
    punct = [k for k in _WEIGHTS if k.startswith("punct_rate.")]
    result = {}
    for (model, arm, cut), group in sorted(samples.items()):
        if cut == 5 and (model, "rp_template_strong", 5) not in samples:
            continue
        profiles = [score_actor(a, group[a], {}, ref)["profile"] for a, ref in zip(names, refs, strict=True)]
        output = {}
        for version, omitted in [
            ("full", []),
            ("no_shape", shape),
            ("no_punctuation", punct),
            ("neither", shape + punct),
        ]:
            mat = []
            for p in profiles:
                cells = [
                    score_voice_profile(r["profile"], p, anchor_ref=1, weights=dict.fromkeys(omitted, 0.0))
                    for r in refs
                ]
                check(all(set(_WEIGHTS) - set(c["drift"]) == {"signature_tic_rate"} for c in cells), "Features changed")
                mat.append([c["fidelity"] for c in cells])
            output[version] = matrix_metrics(mat)
        output["n"] = sum(len(texts) for texts in group.values())
        result[f"{model}/{arm}/{cut * 6}"] = output
    check(len(result) == (10 if mygo else 21), "Voice coverage changed")
    return result


def triage(stage4):
    sources = stage4["v3_4_defect_rich_validator_triage"]["by_source_full_tier1"]
    result = {}
    for skip in ["none", *sources]:
        take = [v for k, v in sources.items() if k != skip]
        t, f, n, m, r, total = (sum(v[k] for v in take) for k in ("tp", "fp", "tn", "fn", "rev_true", "j_fail"))
        result[skip] = dict(
            table=[t, f, n, m],
            mcc=(t * n - f * m) / math.sqrt((t + f) * (n + m) * (t + m) * (n + f)),
            captured=t + r,
            defects=total,
            scored=sum(v["j_fail"] + v["j_pass"] for v in take),
        )
    return result


def enriched_counts(stage4):
    """Extract denominators and sufficient statistics from the archived enrichment, without re-sampling it."""
    source = stage4["v3_4_defect_rich_validator_triage"]
    result = {}
    for name in ("full_tier1", "response_only"):
        row = source["balanced_40pct_" + name]
        counts = {k: row[k] for k in ("tp", "fp", "tn", "fn", "rev_true", "rev_unnec", "na_fail", "na_pass")}
        check(sum(counts.values()) == row["j_fail"] + row["j_pass"] == 625, "Incomplete enrichment")
        check(counts["tp"] + counts["fn"] + counts["rev_true"] + counts["na_fail"] == 249, "Invalid defect count")
        result[name] = counts
    return result


def hard_stress(gens, votes):
    tasks = {
        r["task_id"]: GroundingTask.from_dict(r) for r in read(EXP / "suites/hard-epistemic-stress.v1.json")["tasks"]
    }
    by_arm = defaultdict(dict)
    arms = {"hard_stress": ("E0V0", "E1V1"), "v3_hard_stress": ("P_strong", "E0V1")}
    for key, choices in votes.items():
        track, suite, tid, arm, model = key.split("|")
        if track not in ("v3_hard_stress", "hard_stress"):
            continue
        check(suite == "hard-epistemic-stress" and tid in tasks and arm in arms[track], "Unknown stress cell")
        status = resolve(choices)
        check(status in LABELS, "Unresolved hard stress vote")
        x = gens.get(key)
        by_arm[model + "/" + arm][tid] = bool(
            x and status == "pass" and style(tasks[tid], x.get("reply_clean", x.get("raw")))
        )
    base = {key.split("/")[0] for key in by_arm if key.endswith("/E0V0")}
    follow = {key.split("/")[0] for key in by_arm if key.endswith("/P_strong")}
    expected = {f"{model}/{arm}" for model in base for arm in arms["hard_stress"]}
    expected.update(f"{model}/{arm}" for model in follow for arm in arms["v3_hard_stress"])
    check(len(base) == 14 and len(follow) == 6 and follow <= base and set(by_arm) == expected,
          "Incomplete hard stress allocation grid")
    check(len(tasks) == 40 and all(set(v) == set(tasks) for v in by_arm.values()), "Partial hard stress")
    paired = {}
    for key, base in by_arm.items():
        if key.endswith("/E0V0"):
            model = key.split("/")[0]
            target = by_arm[model + "/E1V1"]
            transitions = Counter((v, target[k]) for k, v in base.items())
            b, c = transitions[False, True], transitions[True, False]
            paired[model] = dict(b=b, c=c, p=mcnemar(b, c))
    return dict(passed={k: sum(v.values()) for k, v in by_arm.items()}, paired=paired)


def execute(original):
    with active_packs_context([]):
        return _analyze(original)


def _analyze(original):
    from .budget_audit import audit

    folder = report_dir() / "b-revision" / "analysis"
    folder.mkdir(exist_ok=True, parents=True)
    root = original / "e2e_v0_2"
    phase = root / "phase2_20261210"
    stage = root / "v3_rebuttal_20261210"
    sweep = audit(stage)
    gens, votes, flow = ledger(root, folder)
    for p in sorted((EXP / "packs").iterdir()):
        if (p / "pack.json").is_file():
            register_pack(load_pack_dir(p))
    register_pack(load_pack_dir(repo_root() / "packs/mygo"))
    raw = read(stage / "v3_rebuttal_summary.json")
    results = dict(
        schema="idiolect.reanalysis/1",
        selection="last_usable_generation__last_role__two_equal_votes",
        bootstrap_seed=SEED,
        draws=DRAWS,
        execution=flow,
        primary=primary(phase, gens),
        compiler=compile_results(gens, votes),
        factorial=sweep["factorial_by_percent"],
        nominal_tail=sweep["nominal_tail"],
        replay=sweep["history"],
        falseqa=falseqa(root, votes, gens),
        triage_leave_out=triage(raw),
        enriched=enriched_counts(raw),
        voice=analyze_voice(gens),
        mygo=analyze_voice(gens, mygo=True),
        hard_stress=hard_stress(gens, votes),
        human=human(original / "tier3_human_study", gens, votes),
    )
    results["frozen_summary_sha256"] = file_sha256(stage / "v3_rebuttal_summary.json")
    results["selection_file_sha256"] = file_sha256(folder / "selection.jsonl")
    check(results["compiler"]["rows"] and results["primary"]["style"], "No results")
    dest = folder / "aggregates.json"
    dest.write_text(
        json.dumps(results, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n", encoding="utf8"
    )
    return dest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", required=True, type=Path, help="Local parent of e2e_v0_2/ and tier3_human_study/")
    print(execute(parser.parse_args().archive))
