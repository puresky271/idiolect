"""精确检验的唯一实现（标准库，无 scipy）。

`tools/gates/accept_check.py` 的锚点密度合并泊松检验与 `multiturn_probe` 的漂移判定
都从这里取实现；family 级配对的符号检验是同一个条件二项检验在曝光量相等时的特例
（p0 = 0.5），所以也走这里，不另写第二套口径。
"""
from __future__ import annotations

import math
from collections import Counter
from collections.abc import Mapping, Sequence
from fractions import Fraction
from typing import Any


def poisson_decrease_pvalue(hits_b: int, chars_b: int, hits_a: int, chars_a: int) -> float:
    """单侧精确检验：after 的率是否显著低于 before。

    条件检验（两泊松率比较的标准精确做法）：零假设两臂率相同，
    给定总命中 N = hits_a + hits_b，after 的命中数 ~ Binomial(N, p0)，
    两臂按曝光量分配命中概率。
    """
    n = hits_a + hits_b
    if hits_a == n or not chars_a or not chars_b:
        return 1.0
    p0 = chars_a / (chars_a + chars_b)
    if n <= 64:
        return sum(math.comb(n, k) * p0 ** k * (1 - p0) ** (n - k) for k in range(hits_a + 1))
    log_n = math.lgamma(n + 1)
    log_p, log_q = math.log(p0), math.log1p(-p0)
    return min(1.0, math.fsum(math.exp(log_n - math.lgamma(k + 1) - math.lgamma(n - k + 1)
                                       + k * log_p + (n - k) * log_q) for k in range(hits_a + 1)))


def critical_drop(hits_b: int, chars_b: int, chars_a: int, alpha: float) -> float | None:
    """当前样本量下能判退化的最小相对降幅；任何降幅都不显著时返回 None（无结论）。"""
    rate_b = hits_b / chars_b if chars_b else 0.0
    if not rate_b:
        return None
    best: int | None = None
    for k in range(hits_b + 1):
        if poisson_decrease_pvalue(hits_b, chars_b, k, chars_a) < alpha:
            best = k
        else:
            break
    if best is None:
        return None
    return 1.0 - (best / chars_a) / rate_b


def sign_test(improved: int, regressed: int, *, alpha: float = 0.05, two_sided: bool = True) -> dict:
    """family 级配对符号检验，默认按双侧显著性报告。

    平局不进 N。返回两个方向的 p 值、当前 N 下能判显著所需的最少同向 family 数，
    以及 `conclusive`：N 太小（任何结果都不可能显著）时为 False，调用方必须报
    「无结论」而不是 PASS。
    """
    n = improved + regressed
    # P(Bin(n, 0.5) <= improved)：退化方向；对称地 P(Bin <= regressed)：改善方向
    p_regression = poisson_decrease_pvalue(regressed, 1, improved, 1) if n else 1.0
    p_improvement = poisson_decrease_pvalue(improved, 1, regressed, 1) if n else 1.0
    if not 0 < alpha < 1:
        raise ValueError("alpha 须在 (0, 1) 内")
    min_n = 1
    while (2 if two_sided else 1) * 0.5 ** min_n >= alpha:
        min_n += 1
    return {"n": n, "improved": improved, "regressed": regressed,
            "p_regression": p_regression, "p_improvement": p_improvement,
            "p_two_sided": min(1., 2 * min(p_regression, p_improvement)),
            "min_families_for_significance": min_n,
            "conclusive": n >= min_n, "alpha": alpha}


def _ratio(a, b):
    return float(Fraction(a) / Fraction(b)) if b else None


def _ratings(values):
    if isinstance(values, (str, bytes)) or not isinstance(values, Sequence):
        raise ValueError("评分必须是数组")
    return values


def cohens_kappa(rater_a: Sequence[Any], rater_b: Sequence[Any]) -> dict:
    """两位评审逐项一致率与机会校正 κ。无样本或机会一致率为一时 κ 未定义。"""
    n = len(_ratings(rater_a))
    if n != len(_ratings(rater_b)):
        raise ValueError("两位评审的评分必须等长")
    a, b = Counter(rater_a), Counter(rater_b)
    if None in a or None in b:
        raise ValueError("含缺测的评分请使用 Krippendorff α")
    matches = sum(x == y for x, y in zip(rater_a, rater_b))
    chance = sum(count * b[label] for label, count in a.items())
    return {"n": n, "observed_agreement": _ratio(matches, n), "expected_agreement": _ratio(chance, n * n),
            "kappa": _ratio(n * matches - chance, n * n - chance)}


def fleiss_kappa(ratings_by_item: Sequence[Sequence[Any]], categories: Sequence[Any] | None = None) -> dict:
    """每行一个项目、每列一位评审。输入是类别标签，所有项目须有相同数量的评审。"""
    n = len(_ratings(ratings_by_item))
    k = len(_ratings(ratings_by_item[0])) if n else 0
    totals = Counter()
    agreements = 0
    for row in ratings_by_item:
        if len(_ratings(row)) != k or k < 2:
            raise ValueError("Fleiss κ 要求每个项目至少两位评审且人数相同")
        counts = Counter(row)
        totals.update(counts)
        agreements += sum(v * (v - 1) for v in counts.values())
    if categories is not None and totals.keys() - set(categories):
        raise ValueError("出现未声明的评分类别")
    if None in totals:
        raise ValueError("含缺测的评分请使用 Krippendorff α")
    chance = sum(v * v for v in totals.values())
    pe = Fraction(chance, (n * k) ** 2) if n else None
    observed = Fraction(agreements, n * k * (k - 1)) if n else None
    return {"n_items": n, "n_raters": k, "p_e": float(pe) if n else None,
            "p_bar": float(observed) if n else None,
            "kappa": _ratio(observed - pe, 1 - pe) if n else None}


def krippendorffs_alpha(reliability_data: Sequence[Sequence[Any]], level: str = "nominal") -> dict:
    """行是评审，列是单位。n_units 包括缺测列，n_pairs 是同单位内可比较的无序对数。

    单位内有序不一致对以 (m-1) 加权。只有至少两次有效评分的单位进入全局类别边际。
    """
    if level != "nominal":
        raise ValueError("只支持 nominal 测量水平")
    _ratings(reliability_data)
    units = len(_ratings(reliability_data[0])) if reliability_data else 0
    if any(len(_ratings(row)) != units for row in reliability_data):
        raise ValueError("每位评审须有相同数量的列，缺测写为 null")
    totals = Counter()
    pairs = 0
    discord = Fraction(0)
    for unit in zip(*reliability_data):
        counts = Counter(x for x in unit if x is not None)
        m = counts.total()
        if m < 2:
            continue
        totals.update(counts)
        pairs += m * (m - 1) // 2
        discord += Fraction(m * m - sum(v * v for v in counts.values()), m - 1)
    total = totals.total()
    do = discord / total if total else None
    de = Fraction(total * total - sum(v * v for v in totals.values()), total * (total - 1)) if total else None
    return {"n_units": units, "n_pairs": pairs, "observed_disagreement": float(do) if total else None,
            "expected_disagreement": float(de) if total else None, "alpha": float(1 - do / de) if de else None}


def validator_alignment(human_labels: Mapping[str, str], auto_verdicts: Mapping[str, str],
                        *, positive: str = "fail", strata_weights: Mapping | None = None,
                        strata: Mapping | None = None) -> dict:
    """Compare decided pairs and account for every human defect, including referrals.

    strata_weights are inverse inclusion probabilities (1/pi), keyed by stratum
    when strata maps item -> stratum, otherwise by item. Weighted rates are
    ratios of Horvitz-Thompson estimated population totals.
    """
    if not isinstance(human_labels, Mapping) or not isinstance(auto_verdicts, Mapping):
        raise ValueError("评审标签与自动判决必须是映射")
    keys = human_labels.keys() | auto_verdicts.keys()
    valid = {"pass", "fail", positive}
    pairs = [(human_labels[k], auto_verdicts[k]) for k in keys
             if human_labels.get(k) in valid and auto_verdicts.get(k) in valid]
    human = [h == positive for h, _ in pairs]
    auto = [a == positive for _, a in pairs]
    cells = Counter(zip(human, auto))
    tp, fp, tn, fn = (cells[k] for k in ((True, True), (False, True), (False, False), (True, False)))
    n = len(pairs)
    tpr = _ratio(tp, tp + fn)
    defects = [k for k, h in human_labels.items() if h == positive]
    referred = sum(auto_verdicts.get(k) == "needs_review" for k in defects)
    result = {"tp": tp, "fp": fp, "tn": tn, "fn": fn, "tpr": tpr, "tnr": _ratio(tn, tn + fp),
            "precision": _ratio(tp, tp + fp), "recall": tpr, "f1": _ratio(2 * tp, 2 * tp + fp + fn),
            "accuracy": _ratio(tp + tn, n), "cohens_kappa": cohens_kappa(human, auto)["kappa"],
            "n_compared": n, "n_skipped": len(keys) - n,
            "human_defects": len(defects), "referred_defects": referred,
            "direct_defect_catch_rate": _ratio(tp, len(defects)), "conditional_recall_decided": tpr,
            "escalation_capture_rate": _ratio(tp + referred, len(defects))}
    if strata_weights is not None:
        caught, predicted, positives = [], [], []
        for item, label in human_labels.items():
            if label not in valid:
                continue
            group = strata.get(item) if strata is not None else item
            weight = strata_weights.get(group)
            if type(weight) not in (float, int) or not math.isfinite(weight) or weight < 1:
                raise ValueError(f"{item} 缺少有效的逆纳入概率权重")
            flagged = auto_verdicts.get(item) == positive
            if flagged:
                predicted.append(weight)
            if label == positive:
                positives.append(weight)
                if flagged:
                    caught.append(weight)
        hits = math.fsum(caught)
        result.update(weighted_precision=_ratio(hits, math.fsum(predicted)),
                      weighted_recall=_ratio(hits, math.fsum(positives)),
                      ht_totals={"caught": hits, "predicted": math.fsum(predicted), "positive": math.fsum(positives)})
    return result


__all__ = ["critical_drop", "poisson_decrease_pvalue", "sign_test", "cohens_kappa", "fleiss_kappa",
           "krippendorffs_alpha", "validator_alignment"]
