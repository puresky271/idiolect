"""评审输入适配层，让 CLI 与工作台共享评分矩阵和标签合同。"""
from __future__ import annotations

import hashlib

from ..schemas import validate_document
from .stats import cohens_kappa, fleiss_kappa, krippendorffs_alpha, validator_alignment


def review_irr(data: dict) -> dict:
    """按提供的评分矩阵选择唯一的评审一致性统计量。"""
    if not isinstance(data, dict):
        raise ValueError("评分输入必须是对象")
    cohen = "rater_a" in data or "rater_b" in data
    if sum((cohen, "ratings_by_item" in data, "reliability_data" in data)) != 1:
        raise ValueError("请提供一组双评审评分、按项目的评分或按评审的评分")
    if cohen:
        if not {"rater_a", "rater_b"} <= data.keys():
            raise ValueError("Cohen κ 需要 rater_a 和 rater_b")
        return cohens_kappa(data["rater_a"], data["rater_b"])
    if "ratings_by_item" in data:
        return fleiss_kappa(data["ratings_by_item"], data.get("categories"))
    return krippendorffs_alpha(data["reliability_data"], data.get("level", "nominal"))


def _insert(labels, task_id, check, status):
    key = f"{task_id}:{check}"
    if key in labels:
        raise ValueError(f"重复的评分键：{key}")
    labels[key] = status


def label_verdicts(document: dict) -> dict:
    """按随包发布的 labels/v1 校验，返回按任务和检查项索引的人工标签。"""
    validate_document(document, "labels/v1")
    result = {}
    for row in document.get("labels", []):
        _insert(result, row["task_id"], row["check"], row["status"])
    return result


def _verdict_map(value):
    if not isinstance(value, dict) or not all(isinstance(v, str) for v in value.values()):
        raise ValueError("判决必须是以任务或检查项标识为键的字符串映射")
    return value


def verify_label_provenance(document, tasks, suite_sha, response_sha, *, strict=False):
    """Verify every supplied binding and report missing fields for legacy labels."""
    missing = []
    def check(source, field, expected, where=""):
        if field not in source:
            missing.append(where + field)
        elif expected is None or source[field] != expected:
            raise ValueError(f"标签绑定不符：{where}{field}")

    check(document, "suite_sha256", suite_sha)
    check(document, "response_sha256", response_sha)
    records = {t["task_id"]: t["record"] for t in tasks}
    for row in document.get("labels", []):
        record = records.get(row["task_id"], {})
        raw = record.get("raw") if record.get("present", True) else None
        digest = hashlib.sha256(raw.encode()).hexdigest() if isinstance(raw, str) else None
        check(row, "raw_sha256", digest, row["task_id"] + "/")
    if strict and missing:
        raise ValueError("unverified_provenance: " + ", ".join(missing))
    return {"provenance": "unverified_provenance" if missing else "verified", "missing_sha": missing}


def review_alignment(human: dict, results: dict, *, strict_sha=False) -> dict:
    """比较简明映射或原生 labels/v1、eval-results/v1，人工改判不能冒充自动判决。"""
    if not isinstance(human, dict) or not isinstance(results, dict):
        raise ValueError("人工标签和评测结果必须是对象")
    labels = label_verdicts(human) if "schema_version" in human else _verdict_map(human)
    snapshot = results if "schema_version" in results else {}
    proof = verify_label_provenance(human if "schema_version" in human else {}, snapshot.get("tasks", []),
                                    (snapshot.get("suite") or {}).get("sha256"),
                                    (snapshot.get("responses") or {}).get("sha256"),
                                    strict=strict_sha)
    if "schema_version" not in results:
        return validator_alignment(labels, _verdict_map(results)) | proof
    if results["schema_version"] != "eval-results/v1":
        raise ValueError("需要 eval-results/v1 或判决映射")
    auto = {}
    for task in results["tasks"]:
        for row in task["checks"]:
            status = "needs_review" if row.get("label_source", "").startswith("human:") else row["status"]
            _insert(auto, task["task_id"], row["check"], status)
    return validator_alignment(labels, auto) | proof
