"""Project caller-supplied, redacted GenAI spans into offline evaluation inputs."""
from __future__ import annotations

import json
from collections.abc import Mapping
from typing import TYPE_CHECKING

from ..evidence_contract import is_private_value
from .explicit_snapshot import SNAPSHOT_SCHEMA, ExplicitSnapshotAdapter

if TYPE_CHECKING:
    from ..evals.tasks import Suite as BenchmarkSuite

_SYSTEM = "gen_ai.system_instructions"
_INPUT = "gen_ai.input.messages"
_OUTPUT = "gen_ai.output.messages"


def _array(value, field):
    if not isinstance(value, list):
        raise ValueError(f"Expected an array for {field}")
    return value


def _object(value, field):
    if not isinstance(value, Mapping):
        raise ValueError(f"Expected an object for {field}")
    return value


def _any_value(value):
    _object(value, "AnyValue")
    if len(value) != 1:
        raise ValueError("Expected exactly one OTLP AnyValue variant")
    kind, data = next(iter(value.items()))
    if kind == "arrayValue":
        return [_any_value(v) for v in _array(_object(data, kind).get("values", []), kind)]
    if kind == "kvlistValue":
        return _attributes(_object(data, kind).get("values", []))
    if kind == "intValue":
        return int(data)
    if kind in {"stringValue", "boolValue", "doubleValue", "bytesValue"}:
        return data
    raise ValueError(f"Unsupported AnyValue: {kind}")


def _attributes(raw):
    if isinstance(raw, Mapping):
        return dict(raw)
    attrs = {}
    for entry in _array(raw, "attributes"):
        entry = _object(entry, "attribute")
        key = entry.get("key")
        if not isinstance(key, str) or key in attrs:
            raise ValueError("Missing or duplicate OTLP attribute key")
        attrs[key] = _any_value(entry.get("value"))
    return attrs


def _require_redaction(*objects, inherited=False, required=True):
    flags = []
    for obj in objects:
        declaration = _object(obj.get("redaction", {}), "redaction")
        flags.extend(obj[key] for key in ("redacted", "idiolect.redacted", "redaction.applied") if key in obj)
        if "applied" in declaration:
            flags.append(declaration["applied"])
    if any(flag is not True for flag in flags) or (required and not (inherited or flags)):
        raise ValueError("Unredacted or undeclared capture: explicit redacted declaration required")
    return inherited or bool(flags)


def _reject_unredacted(value):
    """任何层级的显式否定都优先于外层已脱敏声明。"""
    if isinstance(value, list):
        for item in value:
            _reject_unredacted(item)
    elif isinstance(value, Mapping):
        _require_redaction(value, required=False)
        if value.get("key") in ("redacted", "idiolect.redacted", "redaction.applied"):
            if _any_value(value.get("value")) is not True:
                raise ValueError("Unredacted capture attribute")
        for child in value.values():
            _reject_unredacted(child)


def _groups(payload):
    if isinstance(payload, list):
        yield payload, False
        return
    declared = _require_redaction(_object(payload, "payload"), required=False)
    if "spans" in payload:
        yield _array(payload["spans"], "spans"), declared
        return
    for resource in _array(payload.get("resourceSpans"), "resourceSpans"):
        resource = _object(resource, "resourceSpans entry")
        for scope in _array(resource.get("scopeSpans"), "scopeSpans"):
            scope = _object(scope, "scopeSpans entry")
            yield _array(scope.get("spans"), "spans"), declared


def _spans(payload):
    _reject_unredacted(payload)
    for group, declared in _groups(payload):
        for span in group:
            span = _object(span, "span")
            attrs = _attributes(span.get("attributes", []))
            _require_redaction(span, attrs, inherited=declared)
            yield span, attrs


def _messages(attrs, field, *, strict_text=False):
    """Read structured OTLP messages or their JSON-string representation."""
    if field not in attrs:
        return []
    raw = attrs[field]
    if isinstance(raw, str):
        raw = json.loads(raw)
    rows = []
    raw = _array(raw, field)
    if field == _SYSTEM and raw and all(isinstance(p, Mapping) and "type" in p and "role" not in p for p in raw):
        raw = [{"role": "system", "parts": raw}]
    for message in raw:
        message = _object(message, field)
        role = message.get("role", "system" if field == _SYSTEM else "")
        if not isinstance(role, str) or not role:
            raise ValueError(f"Missing message role in {field}")
        if strict_text and set(message) - {"role", "parts", "content"}:
            raise ValueError("Prompt contains unrepresented message fields")
        parts = message.get("parts", message.get("content", []))
        if isinstance(parts, str):
            text = parts
        else:
            chunks = []
            for part in _array(parts, "message parts"):
                part = _object(part, "message part")
                if part.get("type") == "text":
                    content = part.get("content", part.get("text"))
                    if not isinstance(content, str):
                        raise ValueError("Text parts require string content")
                    chunks.append(content)
                elif strict_text:
                    raise ValueError("Prompt contains a non-text part")
            text = "".join(chunks)
        rows.append((role, text, message.get("finish_reason")))
    return rows


def _metadata(attrs):
    return {k: v for k, v in attrs.items()
            if k in {"gen_ai.request.model", "gen_ai.response.model", "mcp.session.id", "mcp.resource.uri"}
            or k.startswith("gen_ai.usage.")}


def otel_spans_to_snapshot(otlp_payload: Mapping | list, *, observer_id: str, as_of: str,
                           redacted: bool = False, permissions: Mapping | None = None) -> dict:
    """Record captured messages as history visible to the declaring observer."""
    if redacted is not True:
        raise ValueError("An explicit redacted capture is required")
    if not all(isinstance(v, str) and v.strip() for v in (observer_id, as_of)):
        raise ValueError("observer_id and as_of are required")
    perms = {"declared_by": observer_id} if permissions is None else dict(_object(permissions, "permissions"))
    if perms.setdefault("observer_id", observer_id) != observer_id:
        raise ValueError("Conflicting observer_id in permissions")
    records = []
    for _, attrs in _spans(otlp_payload):
        meta = _metadata(attrs)
        scene = meta.get("mcp.session.id")
        if perms.get("scopes") and scene not in perms["scopes"]:
            continue
        locator = meta.get("mcp.resource.uri")
        if any(is_private_value(v) for v in meta.values()):
            raise ValueError("Redact private span metadata before projection")
        captured = [(field, role, text) for field in (_SYSTEM, _INPUT, _OUTPUT)
                    for role, text, _ in _messages(attrs, field) if text.strip()]
        if not captured and meta:
            captured.append(("metadata", "span", "Recorded telemetry"))
        for field, role, text in captured:
            record = {"record_id": f"otel-{len(records) + 1}", "status": "history",
                      "text": f"{role}: {text}", "visible_to": [observer_id],
                      "provenance": {"source": field, **meta}}
            if scene:
                record["scene_id"] = scene
            if locator:
                record["locator"] = locator
            records.append(record)
    if not records:
        raise ValueError("No permitted GenAI or MCP evidence in the capture")
    snapshot = {"schema_version": SNAPSHOT_SCHEMA, "as_of": as_of, "producer": {"system": "otel-genai"},
                "redaction": {"applied": True}, "permissions": perms, "records": records}
    projected = ExplicitSnapshotAdapter().to_context(snapshot)
    if not projected.ok:
        raise ValueError(json.dumps(projected.report.to_dict(), ensure_ascii=False))
    return snapshot


def otel_spans_to_response_set(otlp_payload: Mapping | list, suite: BenchmarkSuite, *, arm: str = "otel",
                               capabilities=None, now=None) -> dict:
    """Bind each output by explicit task ID or an unambiguous captured user turn."""
    from ..evals.pipeline import messages_sha256
    from ..evals.runners import plan_requests

    expected = {r["task_id"]: r["messages_sha256"] for r in plan_requests(suite, capabilities=capabilities, now=now)}
    ids = set(expected)
    records = {}
    for span, attrs in _spans(otlp_payload):
        if _OUTPUT not in attrs:
            continue
        task_id = attrs.get("idiolect.task_id", attrs.get("task_id", span.get("task_id")))
        if task_id is None:
            users = [text for role, text, _ in _messages(attrs, _INPUT) if role == "user"]
            matches = [task.task_id for task in suite.tasks if users and task.user == users[-1]]
            if len(matches) != 1:
                raise ValueError("Ambiguous or missing task binding; supply idiolect.task_id")
            task_id = matches[0]
        if not isinstance(task_id, str) or task_id not in ids or task_id in records:
            raise ValueError(f"Unknown or duplicate task ID: {task_id}")
        outputs = [msg for msg in _messages(attrs, _OUTPUT) if msg[0] == "assistant"]
        if len(outputs) != 1:
            raise ValueError("Each task needs one captured assistant output")
        _, text, finish = outputs[0]
        record = {"task_id": task_id, "raw": text, "telemetry": _metadata(attrs)}
        try:
            captured = _messages(attrs, _SYSTEM, strict_text=True) + _messages(attrs, _INPUT, strict_text=True)
        except ValueError:
            captured = []
        if any(role == "system" for role, _, _ in captured) and any(role == "user" for role, _, _ in captured):
            digest = messages_sha256([{"role": role, "content": content} for role, content, _ in captured])
            record.update(messages_sha256=digest, prompt_binding="bound" if digest == expected[task_id] else "mismatch")
        else:
            record["prompt_binding"] = "incomplete_telemetry"
        if finish:
            record["finish_reason"] = finish
        status = _object(span.get("status", {}), "status")
        if status.get("code") in (2, "STATUS_CODE_ERROR"):
            record["error"] = status.get("message") or "OTLP span error"
        records[task_id] = record
    if not records:
        raise ValueError("No captured task outputs")
    bindings = {r["prompt_binding"] for r in records.values()}
    binding = ("incomplete_telemetry" if "incomplete_telemetry" in bindings else
               "mismatch" if "mismatch" in bindings else "bound")
    return {"schema_version": "response-set/v1", "suite_id": suite.suite_id,
            **({"suite_sha256": suite.sha256} if binding == "bound" else {}),
            "arm": arm, "runner": {"kind": "otel", "synthetic": None,
                                   "prompt_binding": binding},
            "responses": list(records.values())}
