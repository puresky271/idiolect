"""本地审计工作台的 JSON API 与静态文件服务，复用核心装配和评测入口。"""
from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import re
import math
import tempfile
import threading
import webbrowser
from dataclasses import replace
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PureWindowsPath
from urllib.parse import unquote, urlsplit

from . import __version__, pragmatics
from .evals.grounding import check_prompt_boundary, parse_evidence_block
from .evals.manifest import _registry_lock
from .evals.mutants import run_selftest
from .evals.pipeline import eval_now, evaluate_suite, load_response_set
from .evals.review import label_verdicts, review_alignment, review_irr, verify_label_provenance
from .evals.suites import list_builtins, load_responses, load_suite
from .evals.tasks import GroundingTask, canonical_sha256
from .evals.verdict import worst_status
from .evidence_contract import ContractError, parse_evidence_context, validate_evidence_context
from .locales import get_locale
from .packs import list_packs
from .paths import report_dir
from .response_boundary import enforce_response_boundary
from .scene_engine import isolated_session_state
from .schemas import list_schemas
from .workspace import ContextBlock, build_workspace_messages, select_facts


def _suites():
    names = list_builtins()
    rows = []
    for name in names["suites"]:
        suite = load_suite(f"builtin:{name}")
        rows.append({"name": name, "suite_id": suite.suite_id, "version": suite.suite_version,
                     "description": suite.raw.get("description", ""), "capabilities": list(suite.capabilities),
                     "task_count": len(suite.tasks), "sha256": suite.sha256,
                     "replays": ["builtin:" + r for r in names["replays"] if r.rsplit(".", 1)[0] == name]})
    return {"suites": rows}


def _blocks(raw):
    if isinstance(raw, dict):
        raw = list(raw.items())
    if not isinstance(raw, list):
        raise ValueError("blocks 需要层数组或层名映射")
    blocks = []
    for item in raw:
        if isinstance(item, dict):
            block = ContextBlock(**item)
        elif isinstance(item, (list, tuple)) and len(item) == 2:
            block = ContextBlock(*item)
        else:
            raise ValueError("每个块需要 key 和 text")
        if not isinstance(block.key, str) or not isinstance(block.text, str) or not isinstance(block.pinned, bool):
            raise ValueError("块的 key、text 应为字符串，pinned 应为布尔值")
        blocks.append(block)
    return blocks


def _simulate(body):
    actor, query = body.get("actor", ""), body["user_msg"]
    if not isinstance(actor, str) or not isinstance(query, str):
        raise ValueError("actor 和 user_msg 需要字符串")
    locale = get_locale(body.get("locale", "zh")).code
    if len(body.get("blocks", [])) > 200 or len(body.get("fact_records", [])) > 200:
        raise ValueError("blocks 和 fact_records 各最多 200 条")
    blocks = _blocks(body.get("blocks", []))
    ctx, issues = None, []
    if (raw := body.get("evidence_context")) is not None:
        ctx = parse_evidence_context(raw)
        issues = [i.to_dict() for i in validate_evidence_context(raw).issues]
    trace, fact_trace = {}, {}
    options = {k: body[k] for k in ("injection_ledger", "consumption_shadow", "topic_reopen",
                                     "explicit_recall", "fatigue_enabled") if k in body}
    for key in ("topic_reopen", "explicit_recall", "fatigue_enabled"):
        if key in options and not isinstance(options[key], bool):
            raise ValueError(f"{key} 必须为布尔值")
    facts = select_facts(query, body.get("fact_records", []), trace=fact_trace, **options)
    if facts:
        blocks.append(ContextBlock("fact_workspace", "\n".join(f["text"] for f in facts)))
    budget = body.get("budget_chars", 0)
    if type(budget) is not int or budget < 0:
        raise ValueError("budget_chars 必须是非负整数")
    with isolated_session_state():
        messages = build_workspace_messages(actor, query, blocks=blocks, max_chars=budget, locale=locale,
                                            evidence_context=ctx, trace=trace, now=eval_now())
    # 每条合同记录按其原始桶和正文核对，预算摘除应在边界检查中可见。
    claims = [{"claim_id": row.evidence_id, "evidence_id": row.evidence_id, "expected_status": row.status,
               "any_of": [row.text]} for row in ctx.items()] if ctx else []
    task = GroundingTask.from_dict({"actor": actor, "user": query, "expect": {"required_claims": claims}})
    checks = check_prompt_boundary(task, ctx, messages, trace, [])
    check_dicts = [c.to_dict() for c in checks]
    if locale == "en":
        _en_reasons = {
            "装配丢了关键证据：证据层被预算整块摘除": (
                "Required evidence dropped: evidence layer evicted whole-block by budget"
            ),
            "关键证据不在最终 messages 里（adapter 漏桶或上下文缺条目）": (
                "Required evidence missing from compiled messages"
            ),
            "证据块不在最终 messages 里": "Evidence block absent from compiled messages",
            "证据块按设计被预算摘除（装配缺失已记账，回复侧改为不编造）": (
                "Evidence block intentionally evicted by budget (logged for abstention)"
            ),
            "可见包里的时态与标签不符（例如历史被提升为当前）": (
                "Rendered status mismatches expected temporal label"
            ),
            "可见包未覆盖带 expected_status 的条目": (
                "Visible evidence omits items with expected_status"
            ),
            "任务没有证据上下文": "Task has no evidence context",
        }
        for item in check_dicts:
            if item.get("reason") in _en_reasons:
                item["reason"] = _en_reasons[item["reason"]]
    return {"messages": messages, "trace": trace, "fact_trace": fact_trace,
            "rendered_evidence": ctx.render(locale=locale) if ctx else "", "contract_issues": issues,
            "boundary_summary": {"status": worst_status(c.status for c in checks),
                                 "checks": check_dicts}}


def _evaluate(body):
    names = list_builtins()
    name = body["suite"].removeprefix("builtin:")
    if name not in names["suites"]:
        raise ValueError("未知的 suite 名称")
    suite = load_suite("builtin:" + name)
    raw = body["responses"]
    if isinstance(raw, dict):
        responses = load_response_set(raw)
    elif isinstance(raw, str) and raw.startswith("builtin:") and raw[8:] in names["replays"]:
        if raw[8:].rsplit(".", 1)[0] != name:
            raise ValueError("所选回放与 suite 不匹配")
        responses = load_responses(raw, suite)
    else:
        raise ValueError("responses 需要已注册的 builtin: 回放名或 response-set/v1 对象")
    return evaluate_suite(suite, responses, capabilities=body.get("capabilities"))


def _voice_score(body):
    if len(body.get("texts", [])) > 500 or sum(map(len, body.get("by_scene", {}).values())) > 500:
        raise ValueError("语型评分最多接收 500 条文本")
    from .evals.voice_similarity import baseline_for_actor, score_actor

    actor = body["actor"]
    if not isinstance(actor, str) or not actor.strip():
        raise ValueError("需要角色名")
    name, _, entry = baseline_for_actor(actor)
    if "baseline" in body:
        entry["profile"] = body["baseline"]
    if "anchor_ref" in body:
        entry["anchor_ref"] = body["anchor_ref"]
    return {"actor": name, **score_actor(name, body["texts"], body.get("by_scene", {}), entry)}


def _analyze(body):
    text = body["text"]
    if not isinstance(text, str):
        raise ValueError("text 必须为字符串")
    actor = body.get("actor", "")
    if not isinstance(actor, str):
        raise ValueError("actor 必须为字符串")
    for field in ("max_chars", "max_segments"):
        value = body.get(field)
        if value is not None and (type(value) is not int or value < 1):
            raise ValueError(f"{field} 必须是正整数")
    config = None
    if "concrete_lexicon" in body:
        words = body["concrete_lexicon"]
        if not isinstance(words, list) or not all(isinstance(w, str) for w in words):
            raise ValueError("concrete_lexicon 必须为字符串数组")
        defaults = pragmatics.actor_config(actor)
        config = replace(defaults, concrete_lexicon=defaults.concrete_lexicon + tuple(words))
    boundary = enforce_response_boundary(text, max_chars=body.get("max_chars"), max_segments=body.get("max_segments"))
    hits = pragmatics.detect(text, actor, config=config)
    boundary.update(cleaned_text=boundary["clean_text"], truncated=False, stripped_events=boundary["stripped_kinds"],
                    audit={"raw_chars": boundary["raw_chars"], "cleaned_chars": boundary["clean_chars"],
                           "segment_count": len(boundary["segments"]), "raw_sha256": boundary["raw_sha256"],
                           "cleaned_sha256": boundary["clean_sha256"], "changed": text != boundary["clean_text"]})
    return {"pragmatics": hits, "hits": hits, "boundary": boundary}


def _is_reserved_name(value: str) -> bool:
    check = getattr(os.path, "isreserved", None)
    return bool(check(value)) if check is not None else PureWindowsPath(value).is_reserved()


def _component(value):
    if (not isinstance(value, str) or not re.fullmatch(r"[\w-][\w.-]*", value)
            or value.endswith(".") or _is_reserved_name(value)):
        raise ValueError("实验名和文件名必须是单个有效路径分量")
    return value


def _adjudicate(body, root):
    document = body["labels"]
    if isinstance(document, list):
        document = {"schema_version": "labels/v1", "labels": document}
    if len(document.get("labels", [])) > 500:
        raise ValueError("最多接收 500 条标签")
    labels = label_verdicts(document)
    if not labels:
        raise ValueError("缺少可保存的人工评审标签")
    alignment = review_alignment(document, body["auto_verdicts"]) if body.get("auto_verdicts") is not None else None
    root = Path(root).resolve()
    folder = root / _component(body.get("experiment_id", "review"))
    filename = _component(body.get("filename", "labels.json"))
    path = folder / filename
    if path.suffix.lower() != ".json" or not path.resolve().is_relative_to(root) or folder.is_symlink():
        raise ValueError("标签必须写入报告目录内的 JSON 文件")
    if document.get("blind") is True:
        document = {**document, "blind": False, "unverified_blind": True}
    return _save_labels(document, path, len(labels), alignment)


def _save_labels(document, path, count, alignment=None):
    folder = path.parent
    data = (json.dumps(document, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode("utf-8")
    folder.mkdir(parents=True, exist_ok=True)
    tmp = tempfile.NamedTemporaryFile(dir=folder, delete=False)
    temp_path = Path(tmp.name)
    try:
        with tmp:
            tmp.write(data)
        os.replace(temp_path, path)
    finally:
        temp_path.unlink(missing_ok=True)
    return {"saved_path": str(path), "sha256": hashlib.sha256(data).hexdigest(),
            "count": count, "alignment": alignment}


class AdjudicationQueue:
    """Mount one result snapshot and expose only fields needed for a blind vote."""

    def __init__(self, source):
        result = source if isinstance(source, dict) else json.loads(Path(source).read_text("utf-8"))
        if result.get("schema_version") != "eval-results/v1":
            raise ValueError("需要 eval-results/v1")
        self.suite_sha = result["suite"]["sha256"]
        self.response_sha = result["responses"]["sha256"]
        # Registry experiment names may contain the arm label. Use an opaque public queue identifier.
        self.run_id = _component(result.get("run_id") or "run-" + canonical_sha256(result)[:16])
        self.tasks = result["tasks"]
        self.items, self.answers, self.raw_hashes = {}, {}, {}
        for task in self.tasks:
            record = task["record"]
            if not record.get("present", True):
                continue
            raw = record["raw"]
            digest = hashlib.sha256(raw.encode()).hexdigest()
            block = parse_evidence_block(task["messages"])
            evidence = []
            for eid, line in block["lines"].items():
                content = re.sub(r"^- " + re.escape(eid) + r"(?: \[[^\]]*\])*: ", "", line)
                content = re.split(r" \[(?:evidence_refs|provenance): ", content)[0]
                evidence.append({"id": eid, "status": block["sections"][eid], "text": _redact_review_text(content)})
            for check in task["checks"]:
                if check["stage"] != "response" or check["status"] == "not_applicable":
                    continue
                key = (task["task_id"], check["check"])
                if key in self.answers:
                    raise ValueError("挂载结果中有重复的盲评项目")
                item_id = canonical_sha256(key)
                self.items[item_id] = {"id": item_id, "task_id": key[0], "check": key[1], "actor": task["actor"],
                                       "suite": result["suite"]["id"], "user": _redact_review_text(task["user"]),
                                       "reply": _redact_review_text(record.get("clean", raw)), "raw_sha256": digest,
                                       "evidence_summary": evidence}
                human_label = (check.get("label_source") or "").startswith("human:")
                self.answers[key] = {"auto_verdict": "needs_review" if human_label else check["status"],
                                     "reason": "" if human_label else check.get("reason", ""),
                                     "expect": task.get("expect")}
                self.raw_hashes[key] = digest


def _redact_review_text(text):
    text = re.sub(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", "<redacted>", text)
    return re.sub(r"(?:[A-Za-z]:[\\/]|/(?:home|Users)/)\S+", "<redacted>", text)


def _save_vote(root, queue, body, *, reveal):
    run = _component(body.get("run_id", queue.run_id if queue else None))
    labels = body.get("labels")
    rater = _component(body.get("rater_id") or (labels.get("labeler") if isinstance(labels, dict) else None))
    if queue and run != queue.run_id:
        raise ValueError("run_id 与挂载的结果不符")
    root = root.resolve()
    folder = root / "labels" / run
    path = folder / (rater + ".json")
    if not path.resolve().is_relative_to(root) or any(p.is_symlink() for p in (folder.parent, folder, path)):
        raise ValueError("标签路径越界")
    folder.mkdir(parents=True, exist_ok=True)
    with _registry_lock(folder):
        doc = json.loads(path.read_text("utf-8")) if path.exists() else {
            "schema_version": "labels/v1", "run_id": run, "labeler": rater, "rater_id": rater,
            "labels": [], "revealed": [], "blind": False, "first_vote_locked": False}
        if queue:
            for field, expected in (("suite_sha256", queue.suite_sha), ("response_sha256", queue.response_sha)):
                if field in doc and doc[field] != expected:
                    raise ValueError(f"已保存标签的 {field} 不符")
                doc[field] = expected
        if reveal:
            if not queue:
                raise ValueError("揭示需要挂载结果")
            key = (body["task_id"], body["check"])
            answer = queue.answers[key]
            if list(key) not in doc["revealed"]:
                doc["revealed"].append(list(key))
            _save_labels(doc, path, len(doc["labels"]))
            return answer
        incoming = body["labels"]
        if isinstance(incoming, list):
            incoming = {"schema_version": "labels/v1", "labels": incoming}
        keys = label_verdicts(incoming)
        if not 0 < len(keys) <= 500:
            raise ValueError("每次需提交 1 到 500 条标签")
        if queue:
            verify_label_provenance(incoming, queue.tasks, queue.suite_sha, queue.response_sha)
        saved = {(r["task_id"], r["check"]): r for r in doc["labels"]}
        for vote in incoming["labels"]:
            key = (vote["task_id"], vote["check"])
            if queue and key not in queue.answers:
                raise ValueError("投票项目不在挂载队列中")
            prior = saved.get(key, {})
            task_revealed = any(isinstance(r, (list, tuple)) and r and r[0] == key[0] for r in doc["revealed"])
            exposed = bool(task_revealed or prior.get("revealed_before_vote") or
                           body.get("revealed_before_vote") or vote.get("revealed_before_vote") or
                           incoming.get("revealed_before_vote") or body.get("auto_verdicts") is not None)
            if prior and prior["status"] != vote["status"] and not exposed:
                raise ValueError("首次盲评已锁定")
            blind = bool(queue and not exposed and prior.get("blind", True) and incoming.get("blind", True)
                         and body.get("blind", True) and vote.get("blind", True))
            row = {k: vote[k] for k in ("task_id", "check", "status", "note") if k in vote}
            row.update(first_vote_locked=True, first_vote=prior.get("first_vote", vote["status"]),
                       first_vote_blind=prior.get("first_vote_blind", blind), revealed_before_vote=exposed, blind=blind)
            if queue:
                row["raw_sha256"] = queue.raw_hashes[key]
            saved[key] = row
        doc.update(labels=list(saved.values()), blind=all(r["blind"] for r in saved.values()), first_vote_locked=True,
                   revealed_before_vote=any(r["revealed_before_vote"] for r in saved.values()))
        return _save_labels(doc, path, len(saved))


_GET = {"/api/health": lambda: {"ok": True, "version": __version__, "packs": [p.pack_id for p in list_packs()],
                                "suites": list_builtins()["suites"], "schemas": list(list_schemas())},
        "/api/suites": _suites}
_POST = {"/api/workspace/simulate": _simulate, "/api/eval/run": _evaluate, "/api/selftest": lambda _: run_selftest(),
         "/api/pragmatics/check": _analyze, "/api/voice/score": _voice_score, "/api/pragmatics/analyze": _analyze,
         "/api/review/irr": review_irr}


_EXPENSIVE = {"/api/selftest", "/api/eval/run", "/api/workspace/simulate", "/api/voice/score"}
_REQUEST_SLOTS = threading.BoundedSemaphore(4)


def handle_api_request(method, path, body=None, *, report_root=None, results=None) -> tuple[int, dict]:
    """无套接字的路由入口，返回 HTTP 状态码和可序列化对象。"""
    route = urlsplit(path).path
    adjudicate = route in ("/api/review/adjudicate", "/api/labels/save")
    try:
        if route in ("/api/adjudication/queue", "/api/adjudication/reveal") or adjudicate:
            root = Path(report_root) if report_root is not None else report_dir()
            if route == "/api/adjudication/queue":
                if method != "GET":
                    return 405, {"error": "需要 GET"}
                if results is None:
                    return 404, {"error": "未挂载评测结果"}
                return 200, {"run_id": results.run_id, "items": list(results.items.values())}
            if method != "POST":
                return 405, {"error": "需要 POST"}
            if not isinstance(body, dict):
                raise ValueError("请求体必须为 JSON 对象")
            if results is not None or "run_id" in body or "rater_id" in body:
                return 200, _save_vote(root, results, body, reveal=route == "/api/adjudication/reveal")
            if adjudicate:
                return 200, _adjudicate(body, root)
            raise ValueError("未挂载评测结果")
        if route not in _GET and route not in _POST:
            return 404, {"error": "未知 API 路径"}
        if method == "GET" and route in _GET:
            return 200, _GET[route]()
        if method == "POST" and route in _POST:
            if body is None:
                body = {}
            if not isinstance(body, dict):
                raise ValueError("请求体必须为 JSON 对象")
            if route in _EXPENSIVE:
                if not _REQUEST_SLOTS.acquire(blocking=False):
                    return 429, {"error": "工作台并发请求已达上限，请稍后重试"}
                try:
                    return 200, _POST[route](body)
                finally:
                    _REQUEST_SLOTS.release()
            return 200, _POST[route](body)
        return 405, {"error": "该 API 不支持此方法"}
    except ContractError as exc:
        return 400, {"error": str(exc), "contract_issues": [issue.to_dict() for issue in exc.issues]}
    except (ValueError, TypeError, KeyError, IndexError, AttributeError) as exc:
        return 400, {"error": str(exc)}
    except OSError:
        return 500, {"error": "无法读写工作台文件"}


_LOCAL_ORIGIN = re.compile(r"https?://(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?", re.I)
_MAX_BODY = 16 * 1024 * 1024


def _finite_float(token):
    value = float(token)
    if not math.isfinite(value):
        raise ValueError("数值必须有限")
    return value


class _StudioHandler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(30.0)
        super().setup()

    def __init__(self, *args, cors, report_root, static_root, results, **kwargs):
        self.results = results
        self.cors = cors
        self.report_root = report_root
        self.static_root = static_root
        super().__init__(*args, **kwargs)

    def _send(self, status, data, mime):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        origin = self.headers.get("Origin", "")
        if self.cors:
            self.send_header("Vary", "Origin")
            if _LOCAL_ORIGIN.fullmatch(origin):
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(data)

    def _json(self, status, value):
        self._send(status, json.dumps(value, ensure_ascii=False, allow_nan=False).encode(), "application/json")

    def _api(self, body=None):
        self._json(*handle_api_request(self.command, self.path, body, report_root=self.report_root,
                                      results=self.results))

    def do_OPTIONS(self):
        self._send(204, b"", "application/json")

    def do_POST(self):
        if self.headers.get_content_type() != "application/json":
            self._json(415, {"error": "需要 application/json"})
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length < 0 or length > _MAX_BODY:
                self._json(413, {"error": "请求大小超出范围"})
                return
            data = self.rfile.read(length)
            if len(data) != length:
                raise ValueError("请求体不完整")
            body = json.loads(data, parse_float=_finite_float, parse_constant=_finite_float) if data else {}
            if not isinstance(body, dict):
                raise ValueError("请求体必须为 JSON 对象")
        except (ValueError, RecursionError):
            self._json(400, {"error": "无效的 JSON 请求"})
            return
        self._api(body)

    def do_GET(self):
        route = unquote(urlsplit(self.path).path)
        if route.startswith("/api/") or route == "/api":
            self._api()
            return
        relative = route.lstrip("/")
        if any(c in relative for c in ("\\", ":", "\0")) or ".." in relative.split("/"):
            self._json(400, {"error": "无效的静态路径"})
            return
        root = self.static_root
        path = (root / relative).resolve()
        if not path.is_relative_to(root):
            self._json(403, {"error": "静态路径越界"})
            return
        if not path.is_file():
            index = (root / "index.html").resolve()
            if not index.is_relative_to(root):
                self._json(403, {"error": "静态入口越界"})
                return
            if not index.is_file():
                self._json(200, {"ok": True, "studio": "not_built", "api": "/api/health"})
                return
            if path.suffix:
                self._json(404, {"error": "找不到静态资源"})
                return
            path = index
        self._send(200, path.read_bytes(), mimetypes.guess_type(path.name)[0] or "application/octet-stream")


def create_server(host="127.0.0.1", port=8787, *, cors=False, report_root=None, static_root=None, results=None):
    """创建可由调用方关闭的线程服务器；端口 0 由操作系统分配。"""
    static = Path(static_root) if static_root is not None else Path(__file__).with_name("studio_dist")
    source = results if results is not None else os.environ.get("IDIOLECT_STUDIO_RESULTS")
    mounted = AdjudicationQueue(source) if source is not None else None
    handler = partial(_StudioHandler, cors=cors, report_root=report_root, static_root=static.resolve(), results=mounted)
    return ThreadingHTTPServer((host, port), handler)


def main(argv=None) -> int:
    """启动本地工作台，可显式开启本机开发源的跨域读取。"""
    parser = argparse.ArgumentParser(prog="idiolect serve")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--results", type=Path)
    parser.add_argument("--cors", action="store_true")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args(argv)
    with create_server(args.host, args.port, cors=args.cors, results=args.results) as server:
        host, port = server.server_address
        url = f"http://{host}:{port}/"
        print(f"Studio {url}", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0
