"""Frozen, interleaved live experiments with a durable single-writer attempt journal."""
from __future__ import annotations

import json
import os
import random
import time
from collections import defaultdict
from itertools import combinations
from pathlib import Path

from .._completion import payload_metadata
from .manifest import _atomic_json, _registry_lock
from .pipeline import RESPONSE_SCHEMA
from .runners import _connection_config, plan_requests, run_openai_compatible, seed_summary
from .tasks import canonical_sha256


def plan_allocation(suites, *, allocation_seed, replicates=1):
    """Randomize task/replicate blocks and visit each arm exactly once per block."""
    if len(suites) < 2 or type(replicates) is not int or replicates < 1 or type(allocation_seed) is not int:
        raise ValueError("需要至少两个臂、整数随机种子和正整数重复数")
    arms = sorted(suites)
    tasks = {t.task_id: t.family_id for t in suites[arms[0]].tasks}
    if not tasks or any(tasks != {t.task_id: t.family_id for t in s.tasks} for s in suites.values()):
        raise ValueError("各臂必须有相同且非空的任务和 family 配对")
    blocks = [(task_id, rep) for task_id in sorted(tasks) for rep in range(1, replicates + 1)]
    rng = random.Random(allocation_seed)
    rng.shuffle(blocks)
    rows = []
    for index, (task_id, replicate) in enumerate(blocks):
        order = arms.copy()
        rng.shuffle(order)
        for arm in order:
            row = dict(block_id=index + 1, family_id=tasks[task_id], task_id=task_id, arm=arm, replicate=replicate)
            rows.append({"allocation_id": canonical_sha256(row), **row})
    return rows


def _read_attempts(path, pending, slots, hashes):
    """A partial final append is recoverable only when its pre-send reservation exists."""
    history = defaultdict(list)
    if path.exists():
        with path.open("rb+") as source:
            while True:
                offset = source.tell()
                line = source.readline()
                if not line:
                    break
                if not line.endswith(b"\n"):
                    if not pending.exists():
                        raise ValueError("attempts.jsonl 末行不完整")
                    source.truncate(offset)
                    break
                event = json.loads(line)
                slot = slots.get(event["allocation_id"])
                if not slot or any(event.get(k) != v for k, v in slot.items()):
                    raise ValueError("attempts.jsonl 与冻结分配不匹配")
                record = event["record"]
                if (record["task_id"] != slot["task_id"] or
                        record["messages_sha256"] != hashes[slot["arm"]][slot["task_id"]]):
                    raise ValueError("尝试记录与冻结的任务或 prompt 不匹配")
                rows = history[event["allocation_id"]]
                if event["attempt"] != len(rows) + 1:
                    raise ValueError("attempts.jsonl 含有重复或跳号的尝试")
                rows.append(event)
    return history


def _append(path, history, event):
    with path.open("ab") as stream:
        stream.write((json.dumps(event, ensure_ascii=False, allow_nan=False) + "\n").encode("utf-8"))
        stream.flush()
        os.fsync(stream.fileno())
    history[event["allocation_id"]].append(event)


def run_interleaved(suites, output_dir, *, allocation_seed, model, temperature, max_tokens, allow_paid,
                    max_calls, replicates=1, max_retries=1, seed=None, capabilities=None,
                    distinct_prompt_pairs=None, client=None):
    """Run arm -> Suite using one total call budget, including retries and prior attempts.

    All pairs are prompt interventions by default. Supply an explicit subset for a mixed
    design. Each arm/replicate exports one native response set (v1 has one row per task).
    An interrupted in-flight call has unknown delivery and stays recorded without resending.
    """
    allocation = plan_allocation(suites, allocation_seed=allocation_seed, replicates=replicates)
    if not allow_paid or max_calls < len(allocation):
        raise PermissionError("需要显式允许付费，且总预算须覆盖全部分配")
    if type(max_retries) is not int or max_retries < 0:
        raise ValueError("max_retries 必须为非负整数")
    requests = {arm: {r["task_id"]: r for r in plan_requests(suite, capabilities=capabilities)}
                for arm, suite in suites.items()}
    if any(r["boundary_status"] not in ("pass", "not_applicable") for arm in requests.values() for r in arm.values()):
        raise ValueError("发送前合同或 prompt 边界检查失败")
    hashes = {arm: {task: r["messages_sha256"] for task, r in rows.items()} for arm, rows in requests.items()}
    pairs = list(combinations(sorted(suites), 2) if distinct_prompt_pairs is None else distinct_prompt_pairs)
    unchanged = []
    for left, right in pairs:
        same = [task for task in hashes[left] if hashes[left][task] == hashes[right][task]]
        if same:
            unchanged.append({"arms": [left, right], "unchanged_tasks": same})
        if len(same) == len(hashes[left]):
            raise ValueError(f"{left} 与 {right} 的全部 messages_sha256 相同：空消融")
    params = dict(model=model, temperature=temperature, max_tokens=max_tokens, seed=seed)
    plan = {"allocation": allocation, "allocation_seed": allocation_seed, "generation": params,
            "max_retries": max_retries,
            "suite_sha256": {a: s.sha256 for a, s in suites.items()}, "messages_sha256": hashes,
            "distinct_prompt_pairs": [list(pair) for pair in pairs], "prompt_diff_warnings": unchanged}
    root = Path(output_dir)
    root.mkdir(parents=True, exist_ok=True)
    with _registry_lock(root):
        frozen = root / "allocation.json"
        if frozen.exists():
            if json.loads(frozen.read_text("utf-8")) != plan:
                raise ValueError("冻结的 allocation、prompt 或生成参数已改变")
        else:
            if (root / "attempts.jsonl").exists() or (root / "pending.json").exists():
                raise ValueError("已有尝试但缺少冻结的 allocation")
            _atomic_json(frozen, plan)
        pending, journal = root / "pending.json", root / "attempts.jsonl"
        slots = {s["allocation_id"]: s for s in allocation}
        history = _read_attempts(journal, pending, slots, hashes)
        if pending.exists():
            event = json.loads(pending.read_text("utf-8"))
            if len(history[event["allocation_id"]]) < event["attempt"]:
                _append(journal, history, event)
            pending.unlink()
        count = sum(map(len, history.values()))
        for slot in allocation:
            arm, task = slot["arm"], slot["task_id"]
            previous = history[slot["allocation_id"]]
            while not previous or (len(previous) <= max_retries and previous[-1]["record"]["retryable"]):
                if count >= max_calls:
                    raise PermissionError("总调用预算已用尽，已归档的尝试可续跑")
                if previous:
                    time.sleep(min(2 ** min(len(previous) - 1, 3), 8))
                _connection_config(client, model, seed)
                request = requests[arm][task]
                payload = {**params, "messages": request["messages"]}
                if seed is None:
                    del payload["seed"]
                _, meta = payload_metadata(payload)
                unknown = {**meta, "text": "", "usage": {}, "finish_reason": None, "latency_sec": None,
                           "request_id": None, "response_model": None, "task_id": task,
                           "messages_sha256": request["messages_sha256"], "raw": "",
                           "error": "interrupted_delivery_unknown", "retryable": False,
                           "sent_seed": "unknown" if seed is not None else "unset",
                           "requested_seed": seed if seed is not None else "unset",
                           "seed_support_status": "unknown" if seed is not None else "unset"}
                event = {**slot, "attempt": len(previous) + 1, "record": unknown}
                _atomic_json(pending, event)
                response = run_openai_compatible(suites[arm], [request], allow_paid=allow_paid, max_calls=1,
                                                 arm=arm, client=client, **params)
                event["record"] = response["responses"][0]
                _append(journal, history, event)
                pending.unlink()
                count += 1
        exports = {}
        for index, arm in enumerate(sorted(suites), 1):
            exports[arm] = []
            for replicate in range(1, replicates + 1):
                records = [history[s["allocation_id"]][-1]["record"] | {"allocation_id": s["allocation_id"],
                           "replicate": replicate, "attempt": len(history[s["allocation_id"]])}
                           for s in allocation if s["arm"] == arm and s["replicate"] == replicate]
                requested = seed if seed is not None else "unset"
                runner = {**params, "kind": "openai-compatible", "paid": True, "seed": requested,
                          "requested_seed": requested, **seed_summary(records, requested)}
                document = {"schema_version": RESPONSE_SCHEMA, "arm": arm, "suite_id": suites[arm].suite_id,
                            "suite_sha256": suites[arm].sha256, "runner": runner, "responses": records}
                path = root / f"arm-{index}.replicate-{replicate}.responses.json"
                _atomic_json(path, document)
                exports[arm].append(path)
        return exports
