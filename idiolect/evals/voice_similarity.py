"""从回复分布衡量角色语型，保留具体锚点的原始计数与独立门禁。"""
from __future__ import annotations

import math
import re
import unicodedata
from collections import defaultdict
from collections.abc import Mapping, Sequence
from functools import lru_cache
from statistics import fmean

from .. import pragmatics
from ..distill.style_features import (
    ADDRESS_SUFFIX, ANCHOR_WORDS, FILLER_CN, FILLER_WORDS, FIRST_PERSON, LAUGH_MARKS, SECOND_PERSON, Dist,
    anchor_hits_chars, voice_sentences,
)
from ..packs import resolve_actor
from .tasks import canonical_sha256
from .verdict import Check, worst_status

VOICE_BASELINE_SCHEMA = "voice-baseline/v1"
SCORER = "idiolect.voice_similarity"
SCORER_VERSION = "1.1"
CHECKS = tuple("voice." + name for name in
               ("fidelity", "composite", "assistant_ese", "repetition", "separation", "scene_distill"))
_THRESHOLDS = {"min_fidelity": 60.0, "min_composite": 55.0, "max_assistant_ese_rate": 0.15,
               "min_distinct_ratio": 0.70, "min_scene_distill": 0.50}
_PUNCT = {"…": r"[…⋯]+|[·・]{2,}|\.{3,}", "！": "[！!]", "？": "[？?]", "。": "[。.]",
          "、": "、", "，": "[，,]", "—": "[—～~]"}
_SHAPE = ("length", "length_core", "n_sent", "n_clause", "max_sent_len")
_WEIGHTS = {"length": 2., "max_sent_len": 1.5, "n_sent": 1.5, "n_clause": 1.,
            "first_person_per_turn": 1.5, "filler_per_turn": .5, "punct_rate.…": 1.,
            "punct_rate.！": .8, "punct_rate.？": .5, "punct_rate.。": 2., "punct_rate.，": .8,
            "first_person_rate": 1.2, "filler_rate": 1., "laugh_rate": .3, "address_suffix_rate": .5,
            "signature_tic_rate": .5}


def describe_scorers() -> dict:
    """记录参与可比性校验的评分器与版本。"""
    return {"extractor_spec": _extractor_spec(ANCHOR_WORDS), "scorer": SCORER, "version": SCORER_VERSION,
            "checks": list(CHECKS)}


def _extractor_spec(words):
    return {"lexicon_sha256": canonical_sha256(list(words)), "view": "raw"}


def _anchor_words(anchor_lexicon=None, concrete_lexicon=()):
    return tuple(anchor_lexicon) if anchor_lexicon is not None else (*ANCHOR_WORDS, *concrete_lexicon)


@lru_cache(maxsize=128)
def _pattern(words, standalone=False):
    alternatives = []
    for word in sorted(set(words), key=lambda w: (-len(w), w)):
        if not word:
            continue
        literal = re.escape(word)
        if standalone:
            literal = r"(?<!\w)" + literal + r"(?!\w)"
        elif word.isascii() and word[0].isalnum():
            literal = r"(?<![a-z0-9_])" + literal + r"(?![a-z0-9_])"
        alternatives.append(literal)
    return re.compile("|".join(alternatives) or "(?!)", re.I)


def extract_voice_features(text: str, *, anchor_lexicon=None, concrete_lexicon: Sequence[str] = (),
                           signature_tics: Sequence[str] = (),
                           self_references: Sequence[str] | None = None, actor: str = "") -> dict:
    """统计单轮形状、标点、语气与锚点；英文代词只按完整词匹配。"""
    if not isinstance(text, str):
        raise ValueError("回复必须是字符串")
    # 用等长省略号替换连续点，句长按原始字符数计算，点串不重复算作句号。
    normalized = re.sub(_PUNCT["…"], lambda m: "…" * len(m[0]), text)
    punct = {k: len(re.findall(rx, normalized)) for k, rx in _PUNCT.items()}
    sentences = voice_sentences(text)
    core = sum(not (ch.isspace() or unicodedata.category(ch).startswith("P") or ch in "～~♪⋯")
               for ch in text)

    def count(words, standalone=False):
        return len(_pattern(tuple(words), standalone).findall(text))

    hits, chars = anchor_hits_chars([text], anchor_lexicon=_anchor_words(anchor_lexicon, concrete_lexicon))
    first = (*FIRST_PERSON, "i", "me", "my", "mine", "we", "us", "our", "ours")
    return {"length": len(text), "length_core": core, "silent": bool(text.strip()) and not core,
            "n_sent": len(sentences), "max_sent_len": max(map(len, sentences), default=0),
            "n_clause": sum(bool(c.strip()) for c in re.split("[，、,]", text)),
            "punct": punct, "punct_any": {k: bool(v) for k, v in punct.items()},
            "first_person": count(first if self_references is None else self_references),
            "second_person": count((*SECOND_PERSON, "you", "your", "yours")),
            "address_suffix": count(ADDRESS_SUFFIX), "laugh": count((*LAUGH_MARKS, "haha", "lol", "www")),
            "filler": count((*FILLER_WORDS, *sorted(FILLER_CN), "um", "uh", "oh", "hmm", "well"), True),
            "signature_tic": count(signature_tics),
            "anchor_hits": hits, "anchor_chars": chars, "assistant_hits": list(pragmatics.detect(text, actor))}


def build_voice_profile(texts: Sequence[str], *, anchor_lexicon=None, concrete_lexicon=(), signature_tics=(),
                        self_references=None, actor="") -> dict:
    """汇总有效发言的分布，另计沉默回合和全部非空原文的锚点密度。"""
    if not isinstance(texts, Sequence) or isinstance(texts, (str, bytes)) or any(not isinstance(t, str) for t in texts):
        raise ValueError("texts 需要字符串数组")
    features = [extract_voice_features(t, anchor_lexicon=anchor_lexicon, concrete_lexicon=concrete_lexicon,
                                       signature_tics=signature_tics,
                                       self_references=self_references, actor=actor) for t in texts if t.strip()]
    voiced = [f for f in features if not f["silent"]]
    n = len(voiced)

    def rate(values):
        return sum(map(bool, values)) / n if n else 0.

    hits = sum(f["anchor_hits"] for f in features)
    chars = sum(f["anchor_chars"] for f in features)
    distinct = {" ".join(unicodedata.normalize("NFKC", t).casefold().split()) for t in texts if t.strip()}
    p = {"n": n, "total_turns": len(texts), "silent_count": len(features) - n,
         "anchor_hits": hits, "anchor_chars": chars, "anchor_density": 100 * hits / chars if chars else 0.,
         "distinct_ratio": len(distinct) / len(features) if features else 0.,
         "assistant_ese_rate": rate(f["assistant_hits"] for f in voiced),
         "punct_rate": {k: rate(f["punct"][k] for f in voiced) for k in _PUNCT}}
    for k in (*_SHAPE, "first_person", "filler"):
        p[k if k in _SHAPE else k + "_per_turn"] = Dist.of([f[k] for f in voiced]).to_dict()
    for k in ("first_person", "second_person", "address_suffix", "laugh", "filler", "signature_tic"):
        p[k + "_rate"] = rate(f[k] for f in voiced)
    return p


def _finite(value):
    return isinstance(value, (float, int)) and not isinstance(value, bool) and math.isfinite(value)


def _positive_ref(value):
    if not _finite(value) or value <= 0:
        raise ValueError("anchor_ref 必须为有限正数")
    return float(value)


def actor_scenes(scene_baselines, actor):
    """兼容以角色和场景复合键存储的语料表，以及单角色场景表。"""
    return {key.split("|")[-1]: cell for key, cell in scene_baselines.items()
            if not actor or cell.get("char", key.partition("|")[0] if "|" in key else actor) == actor}


def derive_anchor_ref_from_scenes(scene_baselines: Mapping[str, Mapping], actor: str = "") -> float:
    """以样本数加权，保留有观测且密度为零的场景。"""
    total, terms = 0, []
    for cell in scene_baselines.values() if not actor else actor_scenes(scene_baselines, actor).values():
        n, density = cell.get("n"), cell.get("anchor_density")
        if density is None or not n:
            continue
        if not _finite(n) or n < 0 or not _finite(density) or density < 0:
            raise ValueError("场景 anchor_ref 数据无效")
        total += n
        terms.append(n * density)
    return _positive_ref(math.fsum(terms) / total if total else None)


def score_voice_profile(baseline: Mapping, actual: Mapping, *, anchor_ref: float | None = None,
                        weights: Mapping[str, float] | None = None) -> dict:
    """按语料标准差和出现率差异计算保真度，锚点和助手腔单独计分。"""
    ref = _positive_ref(anchor_ref)
    if not baseline.get("n") or not actual.get("n"):
        raise ValueError("语型评分需要非空画像")
    drift, squared, total = {}, 0., 0.
    for key, weight in (_WEIGHTS | dict(weights or {})).items():
        path = key.split(".")
        gold, observed = baseline, actual
        for part in path:
            gold = gold.get(part) if isinstance(gold, Mapping) else None
            observed = observed.get(part) if isinstance(observed, Mapping) else None
        if gold is None or observed is None:
            continue
        if not _finite(weight) or weight < 0:
            raise ValueError(f"无效的特征权重 {key}")
        if isinstance(gold, Mapping):
            sd = gold["sd"]
            if not sd:
                continue
            g, a = gold["mean"], observed["mean"]
            z = (a - g) / sd
            delta = {"z": round(z, 4)}
        else:
            g, a = gold, observed
            z = (a - g) / .5
            delta = {"delta": round(a - g, 4)}
        if not _finite(z):
            raise ValueError(f"无效的特征 {key}")
        drift[key] = {"gold": g, "actual": a, **delta}
        squared += weight * min(abs(z), 4.) ** 2
        total += weight
    if not total:
        raise ValueError("画像没有可比较的特征")
    rmse = math.sqrt(squared / total)
    fidelity = round(max(0., 100 * (1 - rmse / 4)), 1)
    density = actual["anchor_density"]
    anchor = min(density / ref, 1.) * 100
    rate = actual["assistant_ese_rate"]
    penalty = round(min(40., rate * 40.), 1)
    return {"fidelity": fidelity, "rmse": round(rmse, 3), "drift": drift, "anchor_density": density,
            "anchor_ref": ref, "anchor_score": anchor, "assistant_ese_rate": rate, "assistant_penalty": penalty,
            "composite": round(max(0., .65 * fidelity + .35 * anchor - penalty), 1)}


def score_scene_distill(scene_baselines: Mapping[str, Mapping], replies_by_scene: Mapping[str, Sequence[str]], *,
                        anchor_lexicon=None, concrete_lexicon=(), signature_tics=(), actor="") -> dict:
    """对齐同场景长度和句数，锚点比值仅作为诊断。"""
    from ..score.scene_distill import dev

    cells = {}
    for scene, b in actor_scenes(scene_baselines, actor).items():
        if scene not in replies_by_scene:
            continue
        p = build_voice_profile(replies_by_scene[scene], actor=actor, concrete_lexicon=concrete_lexicon,
                                anchor_lexicon=anchor_lexicon,
                                signature_tics=signature_tics)
        if not p["n"]:
            continue
        error = sum(w * dev(p[k][q], b[k][q]) for k, q, w in
                    (("length", "p50", 2.), ("length", "p90", 1.), ("n_sent", "mean", 1.5))) / 4.5
        density = b.get("anchor_density")
        cells[scene] = {"n": p["n"], "length_p50": p["length"]["p50"], "length_p90": p["length"]["p90"],
                        "small_sample": p["n"] < 5, "dev_total": error, "distill": round(max(0., 1 - error), 3),
                        "anchor_ratio": p["anchor_density"] / density if density else None}
    if cells:
        mean = fmean(v["dev_total"] for v in cells.values())
        for v in cells.values():
            v["excess"] = round(v["dev_total"] - mean, 3)
    return cells


def voice_separation_matrix(actor_profiles: Mapping[str, Mapping], actor_baselines: Mapping[str, Mapping],
                            anchor_refs: Mapping[str, float]) -> dict:
    """在每个目标基线上比较同一批发言，只按保真度判断身份和并列。"""
    matrix, details = {}, {}
    for source, p in actor_profiles.items():
        row = matrix[source] = {}
        for target, b in actor_baselines.items():
            score = score_voice_profile(b, p, anchor_ref=anchor_refs.get(target))
            row[target] = {k: score[k] for k in ("fidelity", "composite")}
        own = row[source]["fidelity"]
        other = max((k for k in row if k != source), key=lambda k: row[k]["fidelity"], default=None)
        best = row[other]["fidelity"] if other else None
        margin = round(own - best, 2) if other else None
        details[source] = {"self_fidelity": own, "best_other_actor": other, "best_other_fidelity": best,
                           "margin": margin, "self_identified": margin > 0 if other else None}
    identified = sum(v["self_identified"] is True for v in details.values())
    margins = [v["margin"] for v in details.values() if v["margin"] is not None]
    return {"margin_summary": {"n": len(margins), "min": min(margins, default=None),
                               "max": max(margins, default=None), "mean": fmean(margins) if margins else None},
            "matrix": matrix, "actors": details, "self_identified_count": identified, "total_actors": len(details),
            "accuracy": identified / len(details) if len(actor_baselines) >= 2 and details else None}


def baseline_for_actor(actor, overrides=None, *, providers=None):
    """规范化角色名，套件声明覆盖显式加载包中的同名字段。"""
    match = resolve_actor(actor)
    pack, name = match or (None, actor)
    entry = {}
    if pack and hasattr(pack, "voice_baselines"):
        providers = {} if providers is None else providers
        if pack.pack_id not in providers:
            providers[pack.pack_id] = pack.voice_baselines()
        entry.update(providers[pack.pack_id].get(name, {}))
    for alias, value in (overrides or {}).items():
        if alias == name or (pack and pack.canonicalize_name(alias) == name):
            if not isinstance(value, Mapping):
                raise ValueError(f"voice_baselines.{alias} 需要对象")
            if "scene_baselines" in value and "anchor_ref" not in value:
                entry.pop("anchor_ref", None)
            entry.update(value)
    return name, pack, entry


def profile_options(entry):
    """提取可传给语型画像函数的声明式词表。"""
    keys = ("anchor_lexicon", "concrete_lexicon", "signature_tics", "self_references")
    return {k: entry[k] for k in keys if k in entry}


def validate_baseline(entry, actor=""):
    """检查评分必需的数据与词表；只有有效场景数据可替代显式锚点参照。"""
    if not isinstance(entry, Mapping) or not isinstance(entry.get("profile"), Mapping):
        raise ValueError("缺少角色画像，请提供 voice_baselines 或 --pack-dir packs/mygo")
    if entry.get("schema_version", VOICE_BASELINE_SCHEMA) != VOICE_BASELINE_SCHEMA:
        raise ValueError("未知的语型基线版本")
    profile = entry["profile"]
    if type(profile.get("n")) is not int or profile["n"] < 1:
        raise ValueError("画像需要正整数样本数 n")
    for key in profile_options(entry):
        words = entry[key]
        if not isinstance(words, (list, tuple)) or any(not isinstance(w, str) or not w.strip() for w in words):
            raise ValueError(f"{key} 需要非空词条组成的数组")
    for key in ("length", "n_sent", "n_clause", "max_sent_len", "first_person_per_turn", "filler_per_turn"):
        if key in profile:
            d = profile[key]
            if not isinstance(d, Mapping) or any(not _finite(d.get(k)) or d[k] < 0 for k in ("mean", "sd")):
                raise ValueError(f"画像 {key} 需要有效的 mean 和 sd")
    rates = profile.get("punct_rate", {})
    if not isinstance(rates, Mapping):
        raise ValueError("punct_rate 需要对象")
    for rate in [*rates.values(), *(v for k, v in profile.items() if k.endswith("_rate") and k != "punct_rate")]:
        if not _finite(rate) or not 0 <= rate <= 1:
            raise ValueError("特征出现率须在 [0, 1] 内")
    scenes = entry.get("scene_baselines", {})
    if not isinstance(scenes, Mapping):
        raise ValueError("scene_baselines 需要对象")
    for key, cell in scenes.items():
        if not isinstance(cell, Mapping) or not isinstance(cell.get("length"), Mapping) or not isinstance(
                cell.get("n_sent"), Mapping):
            raise ValueError(f"场景 {key} 缺少长度或句数分布")
        values = (cell["length"].get("p50"), cell["length"].get("p90"), cell["n_sent"].get("mean"),
                  cell.get("anchor_density"))
        if type(cell.get("n")) is not int or cell["n"] <= 0 or any(not _finite(v) or v < 0 for v in values):
            raise ValueError(f"场景 {key} 含无效统计值")
    return _positive_ref(entry["anchor_ref"]) if "anchor_ref" in entry else derive_anchor_ref_from_scenes(scenes, actor)


def score_actor(actor, texts, by_scene, entry):
    """按指定基线计算角色画像、同角色评分和匹配场景的蒸馏分。"""
    options = profile_options(entry)
    scenes = entry.get("scene_baselines", {})
    if not isinstance(scenes, Mapping) or not isinstance(by_scene, Mapping):
        raise ValueError("场景数据需要场景名到数据的映射")
    ref = validate_baseline(entry, actor)
    p = build_voice_profile(texts, actor=actor, **options)
    score = score_voice_profile(entry["profile"], p, anchor_ref=ref)
    cells = score_scene_distill(scenes, by_scene, actor=actor, concrete_lexicon=options.get("concrete_lexicon", ()),
                               anchor_lexicon=options.get("anchor_lexicon"),
                               signature_tics=options.get("signature_tics", ()))
    return {"profile": p, "score": score, "scene_distill": cells}


def record_status(record):
    """识别缺测、生成错误、空白和干跑，保留判定原因。"""
    if not record or not record.get("present", True) or record.get("synthetic") == "dry_run":
        return "missing"
    if record.get("error"):
        return "error"
    if not (record.get("clean") or "").strip() or ("raw" in record and not (record["raw"] or "").strip()):
        return "empty"
    return "pass"


def evaluate_voice_similarity(suite, task_results, *, thresholds=None) -> dict:
    """在相同角色的有效回合上计分，任何缺测均不能贡献通过判定。"""
    limits = _THRESHOLDS | suite.raw.get("voice_thresholds", {}) | dict(thresholds or {})
    for key, value in limits.items():
        maximum = 100 if key in ("min_fidelity", "min_composite") else 1
        if key not in _THRESHOLDS or not _finite(value) or not 0 <= value <= maximum:
            raise ValueError(f"无效的 voice_thresholds.{key}")
    records = {r["task_id"]: r["record"] for r in task_results}
    entries, providers, actors = {}, {}, {}
    texts, scenes = defaultdict(list), defaultdict(lambda: defaultdict(list))
    problems = []
    cell_lengths = defaultdict(dict)
    for task in suite.tasks:
        name, pack, entry = baseline_for_actor(task.actor, suite.raw.get("voice_baselines"), providers=providers)
        entries[name] = entry
        scene = task.raw.get("scene") or (pack.classify_scene(task.user, name) if pack else "")
        lengths = cell_lengths[name].setdefault(scene, [])
        record = records.get(task.task_id)
        status = record_status(record)
        if status != "pass":
            problems.append((status, f"{task.task_id}: {status}"))
            continue
        # 身份识别衡量生成侧：角色专用清洗器会自行插入口癖，不能用它证明区分度。
        reply = record.get("raw", record["clean"])
        texts[name].append(reply)
        if not extract_voice_features(reply)["silent"]:
            lengths.append(len(reply))
        scenes[name][scene].append(reply)
    for name, entry in entries.items():
        if not entry.get("profile"):
            problems.append(("missing", f"{name} 缺少语型画像，请提供 voice_baselines 或 --pack-dir packs/mygo"))
        elif texts[name]:
            if not any(extract_voice_features(t)["length_core"] for t in texts[name]):
                problems.append(("empty", f"{name} 只有沉默回合"))
                continue
            actors[name] = score_actor(name, texts[name], scenes[name], entry)
    separation = voice_separation_matrix({a: item["profile"] for a, item in actors.items()},
                                         {a: entries[a]["profile"] for a in actors},
                                         {a: item["score"]["anchor_ref"] for a, item in actors.items()})
    checks = []

    def check(key, values, reason):
        passed = sum(values.values())
        if problems:
            status = worst_status(p[0] for p in problems)
            reason = "；".join(p[1] for p in problems)
        elif not values:
            status = "not_applicable"
        else:
            status = "pass" if passed == len(values) else "fail"
        checks.append(Check("voice." + key, "style", "response", status, reason, numerator=passed,
                            denominator=len(values), evidence={"criteria_met": values}, scorer=SCORER,
                            scorer_version=SCORER_VERSION).to_dict())

    for key in ("fidelity", "composite"):
        limit = limits["min_" + key]
        check(key, {a: p["score"][key] >= limit for a, p in actors.items()}, f"{key} ≥ {limit}")
    check("assistant_ese", {a: p["score"]["assistant_ese_rate"] <= limits["max_assistant_ese_rate"]
                            for a, p in actors.items()}, f"各角色助手腔率 ≤ {limits['max_assistant_ese_rate']}")
    check("repetition", {a: p["profile"]["distinct_ratio"] >= limits["min_distinct_ratio"]
                         for a, p in actors.items() if len(texts[a]) >= 3},
          f"至少三条回复时去重比例 ≥ {limits['min_distinct_ratio']}")
    check("separation", {a: v["self_identified"] for a, v in separation["actors"].items() if len(actors) >= 2},
          "至少两个角色，每个角色的自身保真度须严格高于其他基线")
    distills = [v["distill"] for p in actors.values() for v in p["scene_distill"].values()]
    mean = fmean(distills) if distills else None
    check("scene_distill", {"mean": mean >= limits["min_scene_distill"]} if distills else {},
          f"匹配场景的平均蒸馏分 ≥ {limits['min_scene_distill']}")
    specs = {a: _extractor_spec(_anchor_words(e.get("anchor_lexicon"), e.get("concrete_lexicon", ())))
             for a, e in entries.items()}
    digests = {spec["lexicon_sha256"] for spec in specs.values()}
    warnings = []
    cell_counts = {}
    for actor, cells in cell_lengths.items():
        cell_counts[actor] = {scene: len(lengths) for scene, lengths in cells.items()}
        for scene, lengths in cells.items():
            if len(lengths) < 5:
                dist = Dist.of(lengths)
                warnings.append({"actor": actor, "scene": scene, "n": dist.n, "warning": "small_sample",
                                 "p50_equals_p90": dist.p50 == dist.p90 if lengths else None})
    return {"scorer_version": SCORER_VERSION, "extractor_spec": {
                "view": "raw", "lexicon_sha256": next(iter(digests)) if len(digests) == 1 else canonical_sha256(specs),
                "by_actor": specs},
            "actors": actors, "separation": separation, "mean_scene_distill": mean, "checks": checks,
            "cell_sample_counts": cell_counts, "warnings": warnings,
            "thresholds": limits}
