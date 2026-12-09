"""Provide pytest fixtures and diagnostic assertions for offline contracts."""
from __future__ import annotations

import json
from collections.abc import Mapping
from pathlib import Path

import pytest

from .evals.pipeline import evaluate_suite, load_response_set
from .evals.suites import load_responses, load_suite
from .evals.tasks import parse_suite
from .evidence_contract import validate_evidence_context
from .pragmatics import detect
from .workspace import ContextWorkspace


@pytest.fixture
def idiolect_workspace() -> ContextWorkspace:
    """Create an independent workspace for each test."""
    return ContextWorkspace()


def assert_evidence_contract(raw_context) -> None:
    """Require a valid v1 contract and display every reported issue on failure."""
    report = validate_evidence_context(raw_context)
    if not report.ok:
        raise AssertionError(json.dumps(report.to_dict(), ensure_ascii=False, indent=2))


def assert_grounded(suite_or_name, responses, *, capabilities=None) -> None:
    """Evaluate parsed objects, JSON objects or named sources and require PASS."""
    suite = suite_or_name
    if isinstance(suite, (str, Path)):
        suite = load_suite(str(suite))
    elif isinstance(suite, Mapping):
        suite = parse_suite(suite)
    if isinstance(responses, (str, Path)):
        responses = load_responses(str(responses), suite)
    elif isinstance(responses, Mapping):
        responses = load_response_set(responses)
    results = evaluate_suite(suite, responses, capabilities=capabilities)
    if results["gate"]["verdict"] != "PASS":
        from .evals.formats import to_sarif

        findings = to_sarif(results)["runs"][0]["results"]
        raise AssertionError(json.dumps({"gate": results["gate"], "findings": findings}, ensure_ascii=False, indent=2))


def assert_no_assistant_ese(text, *, actor="") -> None:
    """Report each pragmatic rule and its matched text spans."""
    hits = detect(text, actor=actor)
    if hits:
        raise AssertionError(json.dumps(hits, ensure_ascii=False))
