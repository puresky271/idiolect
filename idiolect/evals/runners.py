"""回复生成：离线回放、干跑、显式付费的 OpenAI 兼容 runner。

  · 离线（replay / dry-run）：零密钥、零网络、确定性。dry-run 只产生占位记录
    （`synthetic: dry_run`），评分时一律 missing，永远不能通过正式门禁；
  · 付费（openai-compatible）：必须显式 `allow_paid=True`，调用量超过 `max_calls`
    直接拒绝；先估算调用量与输入字符数（token 与费用只有给了单价/tokenizer 才估），
    不会自动开始大批量或跨模型压测。每条记录绑定生成时 messages 的 SHA——事后
    prompt 变了，评分会判产物过期。

生成用的 messages 走 `pipeline.assemble_task`，与评分时重建的是同一条装配链。
"""
from __future__ import annotations

import os
import time
from typing import Any, Mapping
from urllib.error import HTTPError, URLError

from .._completion import complete_detailed, completion_fields, payload_metadata
from ..capabilities import suite_capabilities
from .pipeline import RESPONSE_SCHEMA, Components, compile_task_prompt, eval_now, messages_sha256
from .tasks import Suite


def plan_requests(suite: Suite, *, capabilities=None, runs: int = 1, now=None) -> list[dict]:
    """按评分时同样的规则装配每个任务的 messages（能力未启用就不挂证据块）。"""
    enabled = suite_capabilities(suite.capabilities, capabilities)
    now = now or eval_now()
    components = Components()
    rows = []
    for task in suite.tasks:
        prompt = compile_task_prompt(task, enabled=enabled, components=components, now=now)
        for k in range(runs):
            rows.append({"task_id": task.task_id, "k": k, "messages": prompt.messages,
                         "trace": prompt.trace, "applicable": prompt.applicable, "requires_grounding": prompt.grounding,
                         "boundary_status": prompt.boundary_status, "messages_sha256": prompt.messages_sha256})
    return rows


def estimate(requests: list[dict], *, max_tokens: int, price_in_per_1k: float | None = None,
             price_out_per_1k: float | None = None, chars_per_token: float | None = None) -> dict:
    """调用量与输入规模估算。没有 tokenizer 时 token 只按调用方给的字符/token 比例粗估。"""
    chars = sum(len(m["content"]) for r in requests for m in r["messages"])
    out: dict[str, Any] = {"calls": len(requests), "input_chars": chars,
                           "max_output_tokens_total": len(requests) * max_tokens,
                           "input_tokens": "unknown", "cost": "unknown（未提供单价）"}
    if chars_per_token:
        tokens_in = chars / chars_per_token
        out["input_tokens"] = f"≈{tokens_in:.0f}（按 {chars_per_token} 字符/token 粗估，不是 tokenizer 计数）"
        if price_in_per_1k is not None and price_out_per_1k is not None:
            cost = tokens_in / 1000 * price_in_per_1k + out["max_output_tokens_total"] / 1000 * price_out_per_1k
            out["cost"] = f"≤{cost:.4f}（输出按上限计）"
    return out


def dry_run_responses(suite: Suite, requests: list[dict]) -> dict:
    """干跑占位回复集：不调模型，评分时一律 missing。"""
    return {"schema_version": RESPONSE_SCHEMA, "suite_id": suite.suite_id, "suite_sha256": suite.sha256,
            "arm": "dry-run", "runner": {"kind": "dry-run", "synthetic": "dry_run",
                                         "note": "占位：不调模型，不能升格为实测"},
            "responses": [{"task_id": r["task_id"], "raw": "", "synthetic": "dry_run",
                           "messages_sha256": r["messages_sha256"]} for r in requests if r["k"] == 0]}


def _connection_config(client, model, seed):
    if seed is not None and type(seed) is not int:
        raise ValueError("seed 必须是整数")
    base = key = ""
    if client is None:
        key = os.environ.get("LLM_API_KEY", "").strip()
        base = os.environ.get("LLM_BASE_URL", "").strip()
        if not (key and base and model):
            raise RuntimeError("需要环境变量 LLM_API_KEY / LLM_BASE_URL / LLM_MODEL")
    return base, key


def run_openai_compatible(suite: Suite, requests: list[dict], *, allow_paid: bool, max_calls: int,
                          model: str, temperature: float, max_tokens: int, arm: str,
                          client: Any = None, seed: int | None = None) -> dict:
    """真实调用。`client` 可注入（测试用假客户端）；不注入时按环境变量建 OpenAI 客户端。"""
    if not allow_paid:
        raise PermissionError("付费 runner 需要显式 allow_paid=True（CLI：--yes）")
    if len(requests) > max_calls:
        raise PermissionError(f"本次计划 {len(requests)} 次调用，超过上限 --max-calls {max_calls}")
    if any(r["k"] > 0 for r in requests) or len({r["task_id"] for r in requests}) != len(requests):
        raise ValueError("response-set/v1 每个任务一条回复；多次重复请分多个臂分别运行")
    if any(r.get("boundary_status") not in ("pass", "not_applicable") for r in requests):
        raise ValueError("发送前合同或 prompt 边界检查失败")
    if any(messages_sha256(r["messages"]) != r["messages_sha256"] for r in requests):
        raise ValueError("发送前 messages_sha256 不匹配")
    base, key = _connection_config(client, model, seed)
    requested = seed if seed is not None else "unset"
    rows = []
    for req in requests:
        payload = dict(model=model, messages=req["messages"], temperature=temperature, max_tokens=max_tokens)
        if seed is not None:
            payload["seed"] = seed
        _, meta = payload_metadata(payload)
        row = {**meta, "task_id": req["task_id"], "messages_sha256": req["messages_sha256"], "raw": "",
               "text": "", "usage": {}, "finish_reason": None, "request_id": None, "response_model": None,
               "requested_seed": requested, "sent_seed": requested, "seed_support_status": "unset",
               "error": "", "retryable": False}
        start = time.perf_counter()
        try:
            result = (complete_detailed(base, key, **payload) if client is None
                      else completion_fields(client.chat.completions.create(**payload)))
            row.update(result, raw=result["text"])
            if seed is not None:
                row["seed_support_status"] = "supported"  # Endpoint accepted the parameter.
        except Exception as exc:  # noqa: BLE001 - keep every attempted observation
            status = getattr(exc, "status_code", None) or getattr(exc, "code", None)
            detail = str(exc)
            if isinstance(exc, HTTPError):
                with exc:
                    try:
                        detail += exc.read(4096).decode("utf-8", errors="replace")
                    except OSError:
                        pass  # The status code still describes the failed attempt.
            if seed is not None:
                reasons = ("unsupported", "not supported", "unexpected keyword", "unrecognized", "unknown parameter",
                           "does not support", "not allowed")
                rejected = "seed" in detail.lower() and any(w in detail.lower() for w in reasons)
                row["seed_support_status"] = "unsupported" if rejected else "unknown"
                if rejected and isinstance(exc, TypeError):
                    row["sent_seed"] = "unset"
                    row["sent_params"] = {}
            transient = status in (408, 429, 500, 502, 503, 504) or isinstance(exc, (TimeoutError, ConnectionError))
            if isinstance(exc, URLError) and not isinstance(exc, HTTPError):
                transient = isinstance(exc.reason, (TimeoutError, ConnectionError))
            error = type(exc).__name__ + (f" (HTTP {status})" if status else "")
            if isinstance(exc, TimeoutError) and str(exc):
                error += ": " + str(exc)
                for secret in (base, key):
                    if secret:
                        error = error.replace(secret, "<redacted>")
            row.update(error=error,
                       http_status=status, retryable=transient, request_id=getattr(exc, "request_id", None))
        row["latency_sec"] = time.perf_counter() - start
        row["sec"] = round(row["latency_sec"], 2)
        rows.append(row)
    runner = {"kind": "openai-compatible", "model": model, "temperature": temperature,
              "max_tokens": max_tokens, "paid": True, "synthetic": None, "seed": requested,
              "requested_seed": requested, **seed_summary(rows, requested)}
    return {"schema_version": RESPONSE_SCHEMA, "suite_id": suite.suite_id, "suite_sha256": suite.sha256,
            "arm": arm, "runner": runner, "responses": rows}


def seed_summary(rows, requested):
    """Summarize acceptance across all attempts represented by a response set."""
    statuses = {r["seed_support_status"] for r in rows}
    sent = {r["sent_seed"] for r in rows}
    return {"sent_seed": next(iter(sent)) if len(sent) == 1 else "unset" if not sent else "mixed",
            "seed_support_status": next(iter(statuses)) if len(statuses) == 1 else
            "unset" if requested == "unset" else "unknown"}


def runner_summary(responses: Mapping[str, Any]) -> dict:
    """回复集的运行统计：总数、报错、空回复、因长度截断。"""
    rows = responses.get("responses", [])
    return {"total": len(rows), "errors": sum(1 for r in rows if r.get("error")),
            "empty": sum(1 for r in rows if not str(r.get("raw", "")).strip()),
            "length_finish": sum(1 for r in rows if r.get("finish_reason") == "length")}


__all__ = ["dry_run_responses", "estimate", "plan_requests", "run_openai_compatible", "runner_summary"]
