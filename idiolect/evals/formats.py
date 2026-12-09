"""Render offline evaluation and mutation checks for CI consumers."""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from collections.abc import Mapping

_FAILURE = {"fail", "error", "empty", "missing", "invalid"}
_REVIEW = {"needs_review", "inconclusive"}
_XML_INVALID = re.compile(r"[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\U00010000-\U0010FFFF]")


def _eval_checks(results):
    for task in results["tasks"]:
        for check in task["checks"]:
            yield {**check, "task_id": task["task_id"], "family_id": task["family_id"]}
    for check in results.get("voice_checks", ()):
        yield {**check, "task_id": "", "family_id": ""}
    gate = results["gate"]
    yield {"check": "eval.gate", "task_id": "", "family_id": "", "axis": "", "stage": "gate",
           "status": gate["verdict"].lower(), "reason": "\n".join(gate.get("reasons", []))}


def _selftest_checks(report):
    def row(name, stage, ok, reason):
        return {"check": name, "task_id": "", "family_id": "", "axis": "", "stage": stage,
                "status": "pass" if ok else "fail", "reason": reason}

    code = report["baseline"]["exit_code"]
    yield row("selftest.baseline", "gate", code == 0, f"Baseline exit code {code}")
    for mutant in report["mutants"]:
        yield row(mutant["mutant_id"], mutant["injection"], mutant["ok"],
                  f"{mutant['outcome']}: {mutant['description']}")
    for control in report["controls"]:
        reason = "\n".join(control["reasons"]) or control["description"]
        yield row(control["control_id"], "gate", not control["false_positive"], reason)


def _junit(name, checks):
    root = ET.Element("testsuites")
    suite = ET.SubElement(root, "testsuite", name=name)
    counts = dict(tests=0, failures=0, errors=0, skipped=0)
    for check in checks:
        counts["tests"] += 1
        case = ET.SubElement(suite, "testcase", name=check["check"], classname=check["task_id"] or name)
        status = check["status"]
        if status in _FAILURE:
            tag, count = "failure", "failures"
        elif status in _REVIEW:
            tag, count = "error", "errors"
        elif status in {"not_applicable", "underpowered"}:
            tag, count = "skipped", "skipped"
        elif status == "pass":
            continue
        else:
            raise ValueError(f"Unknown check status: {status}")
        counts[count] += 1
        detail = ET.SubElement(case, tag, message=check.get("reason") or status)
        if tag != "skipped":
            detail.set("type", status)
    for element in (root, suite):
        element.attrib.update({k: str(v) for k, v in counts.items()})
    return _XML_INVALID.sub("\ufffd", ET.tostring(root, encoding="unicode"))


def _sarif(checks):
    rules = {}
    findings = []
    for check in checks:
        key = check["check"]
        rules.setdefault(key, {"id": key})
        status = check["status"]
        if status in {"pass", "not_applicable", "underpowered"}:
            continue
        if status not in _REVIEW | _FAILURE:
            raise ValueError(f"Unknown check status: {status}")
        props = {k: check.get(k, "") for k in ("task_id", "family_id", "axis", "stage", "reason", "status")}
        findings.append({"ruleId": key, "level": "warning" if status in _REVIEW else "error",
                         "message": {"text": props["reason"] or status}, "properties": props})
    driver = {"name": "idiolect", "rules": list(rules.values())}
    return {"$schema": "https://json.schemastore.org/sarif-2.1.0.json", "version": "2.1.0",
            "runs": [{"tool": {"driver": driver}, "results": findings}]}


def to_junit_xml(eval_results: Mapping) -> str:
    """Serialize task checks and the overall gate as JUnit XML."""
    return _junit(eval_results["suite"]["id"], _eval_checks(eval_results))


def to_sarif(eval_results: Mapping) -> dict:
    """Return SARIF findings with their originating task, family, axis and stage."""
    return _sarif(_eval_checks(eval_results))


def selftest_to_junit_xml(report: Mapping) -> str:
    """Render baseline, mutants and negative controls as individual test cases."""
    return _junit("idiolect.selftest", _selftest_checks(report))


def selftest_to_sarif(report: Mapping) -> dict:
    """Report surviving mutants, baseline failures and false positives."""
    return _sarif(_selftest_checks(report))
