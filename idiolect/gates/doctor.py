"""Diagnose offline evaluation, optional pack wiring and unexpected writes."""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import os
import re
import subprocess
import sys
import time
from pathlib import Path

from idiolect import clock as MOCK
from idiolect.paths import ROOT, load_mygo, report_dir
from . import meta_gate, style_gate


class Result:
    """Collect check outcomes and timing details."""
    def __init__(self) -> None:
        self.rows: list[dict] = []

    def add(self, name: str, ok: bool | None, detail: str = "", sec: float = 0.0) -> None:
        status = "SKIP" if ok is None else ("PASS" if ok else "FAIL")
        self.rows.append({"name": name, "status": status, "detail": detail, "sec": round(sec, 2)})
        print(f"[{status}] {name:<28} {detail}", flush=True)

    @property
    def failed(self) -> list[dict]:
        return [r for r in self.rows if r["status"] == "FAIL"]


def fingerprint(root: Path) -> dict[str, str]:
    """Hash repository inputs, pruning output, dependency and cache directories."""
    skip = style_gate._SKIP_DIRS | {".ruff_cache", ".mypy_cache"}
    out = {}
    for directory, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in skip and not d.endswith(".egg-info")]
        for name in files:
            path = Path(directory) / name
            if path.suffix not in {".pyc", ".pyo"}:
                with path.open("rb") as stream:
                    out[str(path.relative_to(root))] = hashlib.file_digest(stream, "sha256").hexdigest()
    return out


def check_eval_contracts(res: Result, with_mygo=False) -> None:
    """评测合同（v0.1.2）：内置数据合法、四种能力模式各自得到预期门禁，负对照必须 FAIL。

    全部在内存里跑（不登记、不写文件），回放都是合成回复——这里验证的是链路，不是模型。
    """
    from idiolect.evals.cli import _validate_any
    from idiolect.evals.pipeline import evaluate_suite
    from idiolect.evals.suites import BUILTIN_EXAMPLES, BUILTIN_SUITES, load_responses, load_suite, read_json_source

    t0 = time.time()
    bad = []
    for name in list(BUILTIN_SUITES) + list(BUILTIN_EXAMPLES):
        _schema, report = _validate_any(read_json_source(name))
        if not report.get("ok"):
            bad.append(name)
    res.add("评测.内置合同", not bad,
            f"{len(BUILTIN_SUITES)} suite + {len(BUILTIN_EXAMPLES)} 样例；不合格={bad or '无'}",
            time.time() - t0)

    # (suite, 回放, 启用能力, 预期门禁)：四种模式 + 三个负对照
    cases = [
        ("socratic-tutor", "socratic-tutor.healthy", "style", "PASS"),
        ("clinical-triage", "clinical-triage.healthy", "style,epistemic", "PASS"),
        ("socratic-tutor", "socratic-tutor.defects", "style,epistemic", "FAIL"),
        ("clinical-triage", "clinical-triage.defects", "style,epistemic", "FAIL"),
        ("spatiotemporal-core", "spatiotemporal-core.healthy", "spatiotemporal", "PASS"),
        ("long-context-smoke", "long-context-smoke.healthy", "long-context-stress", "PASS"),
        ("long-context-smoke", "long-context-smoke.healthy", "long-context-stress,spatiotemporal", "PASS"),
        ("spatiotemporal-core", "spatiotemporal-core.defects", "spatiotemporal", "FAIL"),
        ("long-context-smoke", "long-context-smoke.lost_middle", "long-context-stress,spatiotemporal", "FAIL"),
        ("long-context-smoke", "long-context-smoke.failure_controls", "long-context-stress", "FAIL"),
    ]
    t0 = time.time()
    if with_mygo:
        cases.extend((name, f"{name}.healthy", "", "PASS") for name in ("language-only", "mygo-five-showcase"))
    wrong = []
    for suite_name, replay, caps, want in cases:
        suite = load_suite(suite_name)
        got = evaluate_suite(suite, load_responses(f"builtin:{replay}", suite), capabilities=caps)["gate"]["verdict"]
        if got != want:
            wrong.append(f"{replay}[{caps or 'style'}]={got}≠{want}")
    res.add("评测.能力模式", not wrong, f"{len(cases)} 例（仅语言/单独时空/单独长上下文/联合 + 负对照）；"
            f"不符={wrong or '无'}", time.time() - t0)


def check_selftest(res: Result) -> None:
    """同链变异自测：变异体全部被检出、等价体不被误判、健康反控制零误报。"""
    from idiolect.evals.mutants import run_selftest

    t0 = time.time()
    s = run_selftest()["summary"]
    res.add("评测.同链变异自测", s["ok"],
            f"检出 {s['killed']}/{s['mutants']}｜存活={s['survivors'] or '无'}｜反控制误报="
            f"{s['control_false_positives'] or '无'}｜按阶段 {s['detected_by_stage']}", time.time() - t0)


def check_doc_test_count_claims(res: Result) -> None:
    """文档不得固化 pytest 项数；契约持续增长，静态数字一定会漂移。"""
    hard_count = re.compile(r"\d+\s*(?:项|件|tests?)", re.I)
    bad: list[str] = []
    for path in sorted((ROOT / "docs").glob("*.md")):
        for lineno, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if "pytest" in line.lower() and hard_count.search(line):
                bad.append(f"{path.relative_to(ROOT)}:{lineno}")
    res.add("文档.pytest 项数", not bad,
            f"硬编码项数={bad or '无'}；精确数量以现场运行结果为准")


def _command(res, name, args):
    result = subprocess.run([sys.executable, "-X", "utf8", *args], cwd=ROOT,
                            capture_output=True, text=True, encoding="utf-8", errors="replace")
    lines = (result.stderr if result.returncode and result.stderr else result.stdout).strip().splitlines()
    res.add(name, result.returncode == 0, lines[-1] if lines else "")


def _mygo_checks(res, fast, live):
    from packs.mygo.tools import doctor_checks as checks

    load_mygo()
    sizes = checks.check_assembly(res)
    checks.check_scenes(res)
    checks.check_forbidden(res, sizes)
    checks.check_fixtures(res)
    checks.check_data(res)
    checks.check_cli_safety(res)
    checks.check_readme_tables(res)
    check_doc_test_count_claims(res)
    if not fast:
        for name in ("audit_role_packages", "_gen_scene_check", "_tl_deep_check"):
            _command(res, name, ["-m", f"packs.mygo.tools.gates.{name}"])
        for name in ("oob_check", "evidence_check"):
            _command(res, name, ["-m", f"idiolect.gates.{name}"])
    if live:
        checks.check_llm(res)


def _run(fast, with_mygo, live=False):
    from idiolect.packs import active_packs_context, list_packs

    res = Result()
    checkout = (ROOT / "pyproject.toml").is_file()
    source = ROOT if checkout else Path(__file__).resolve().parents[1]
    before = fingerprint(source)
    with active_packs_context(p for p in list_packs() if p.pack_id in {"clinical-triage", "socratic-tutor"}):
        try:
            _command(res, "Core imports (-S)", ["-S", "-c", "import idiolect.__main__, idiolect.evals.pipeline; "
                                                 "from idiolect.gates import accept_check, doctor, dump, "
                                                 "dump_workspace, evidence_check, meta_gate, oob_check, style_gate"])
            if with_mygo:
                _mygo_checks(res, fast, live)
            check_eval_contracts(res, with_mygo)
            if not fast:
                check_selftest(res)
                res.add("Style gate", style_gate.main([str(source)]) == 0)
                res.add("Meta gate", meta_gate.main([]) == 0)
                if checkout and importlib.util.find_spec("pytest"):
                    tests = ["tests"] if with_mygo else [
                        f"tests/test_{name}.py" for name in ("evidence_contract", "snapshot_adapter", "long_context",
                                                            "mutation_selftest", "manifest_compare")]
                    _command(res, "pytest", ["-m", "pytest", "-q", *tests])
                else:
                    res.add("pytest", None, "Requires pytest and a source checkout")
        except (ImportError, OSError, ValueError, KeyError) as exc:
            res.add("Doctor", False, str(exc))
    after = fingerprint(source)
    changed = sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))
    res.add("Zero writes", not changed, ", ".join(changed))
    status = "FAIL" if res.failed else "PASS"
    print(f"[doctor] {status}")
    if checkout:
        output = report_dir()
        output.mkdir(parents=True, exist_ok=True)
        lines = [f"# Offline smoke · {status}", "", MOCK.describe(), "", "| Check | Result | Detail |", "|---|---|---|"]
        lines.extend(f"| {r['name']} | {r['status']} | {r['detail'].replace('|', '/')} |" for r in res.rows)
        (output / "offline_smoke.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return int(bool(res.failed))


def run_doctor(fast=False, with_mygo=False) -> int:
    """Run offline health checks and return a process exit code."""
    return _run(fast, with_mygo)


def main(argv=None) -> int:
    """Parse diagnostic options and run the selected checks."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fast", action="store_true", help="Skip selftest, gates and pytest")
    parser.add_argument("--with-mygo", action="store_true", help="Include repository MyGO checks")
    args = parser.parse_args(argv)
    return run_doctor(args.fast, args.with_mygo)


def legacy_main(argv=None) -> int:
    """Keep the legacy smoke command flags and default pack coverage."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--with-llm", action="store_true")
    parser.add_argument("--mock-now")
    args = parser.parse_args(argv)
    if args.mock_now:
        os.environ[MOCK.ENV_VAR] = args.mock_now
    return _run(args.fast, True, args.with_llm)


if __name__ == "__main__":
    raise SystemExit(main())
