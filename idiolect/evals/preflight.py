"""Offline task-level coverage of the same prompts the runner would send."""
from __future__ import annotations

from collections import Counter
from dataclasses import replace

from ..capabilities import suite_capabilities
from ..locales import detect_locale
from .grounding import parse_evidence_block
from .pipeline import Components, compile_task_prompt, eval_now

MECHANISMS = ("current", "history", "unknown", "valid_until", "hidden_values", "budget_trim", "turn_logic")


def audit_suite(suite, *, capabilities=None):
    """Count tasks activating each mechanism under the selected generation settings."""
    enabled = suite_capabilities(suite.capabilities, capabilities)
    options = dict(enabled=enabled, components=Components(), now=eval_now())
    counts = dict.fromkeys(MECHANISMS, 0)
    languages, locales, policies = Counter(), Counter(), Counter()
    boundary_errors = []
    for task in suite.tasks:
        prompt = compile_task_prompt(task, **options)
        languages[detect_locale(task.user)] += 1
        locales[task.assembly.get("locale", "zh")] += 1
        policies[task.expect.policy] += 1
        if prompt.boundary_status not in ("pass", "not_applicable"):
            boundary_errors.append(task.task_id)
        sections = parse_evidence_block(prompt.messages)["sections"]
        for bucket in ("current", "history", "unknown"):
            counts[bucket] += bucket in sections.values()
        if prompt.context:
            counts["valid_until"] += any(item.valid_until for bucket in ("current", "history", "unknown")
                                         for item in getattr(prompt.context, bucket))
        counts["hidden_values"] += bool(task.hidden_values() and prompt.applicable and prompt.grounding)
        counts["budget_trim"] += bool(prompt.trace.get("trimmed"))
        if task.assembly.get("include_turn_logic", True):
            control = replace(task, assembly={**task.assembly, "include_turn_logic": False})
            counts["turn_logic"] += compile_task_prompt(control, **options).messages != prompt.messages
    minimum = int(suite.preregistration.get("min_families_for_claims", 6))
    families = len(suite.families)
    warnings = [f"zero_activation: {key}" for key, value in counts.items() if not value]
    if families < minimum:
        warnings.append("underpowered")
    return {"suite_id": suite.suite_id, "capabilities": list(enabled), "tasks": len(suite.tasks),
            "families": families, "min_families_for_claims": minimum, "meets_min_families": families >= minimum,
            "languages": {"en": 0, "zh": 0, **languages}, "assembly_locales": dict(locales),
            "policies": dict(policies), "mechanisms": counts,
            "count_unit": "tasks", "boundary_errors": boundary_errors, "warnings": warnings}
