"""Check source formatting, documentation presence and Simplified Chinese spelling."""
from __future__ import annotations

import argparse
import ast
import io
import json
import os
import re
import sys
import tokenize
from pathlib import Path

from idiolect.paths import ROOT


_SKIP_DIRS = {".git", "__pycache__", ".pytest_cache", "report", "raw", ".venv", "venv", "build",
              "dist", ".workbuddy", "node_modules", "studio_dist"}
# 繁体专用字：只收简体与日文都不用的字形，避免误伤日文台词与日文汉字
_TRADITIONAL_ONLY = set("這們說會對實關點裡從應來與")


def _rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix() if path.is_relative_to(ROOT) else path.as_posix()


def iter_files(targets: list[str]) -> list[Path]:
    """Collect Python sources from the selected roots."""
    default_root = ROOT if (ROOT / "pyproject.toml").is_file() else ROOT / "idiolect"
    paths = [Path(t).resolve() for t in targets] if targets else [default_root]
    out = set()
    for base in paths:
        if any(part in _SKIP_DIRS or part.endswith(".egg-info") for part in Path(_rel(base)).parts):
            continue
        if base.is_file():
            if base.suffix == ".py":
                out.add(base)
            continue
        for directory, dirs, files in os.walk(base):
            dirs[:] = [name for name in dirs if name not in _SKIP_DIRS and not name.endswith(".egg-info")]
            out.update(Path(directory) / name for name in files if name.endswith(".py"))
    return sorted(out)


def check_file(path: Path) -> list[dict]:
    """Return source style violations for one file."""
    rel = _rel(path)
    issues: list[dict] = []

    def add(line: int, code: str, msg: str) -> None:
        issues.append({"file": rel, "line": line, "code": code, "message": msg})

    raw = path.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        add(1, "bom", "文件带 UTF-8 BOM")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        add(1, "encoding", f"不是 UTF-8：{exc}")
        return issues
    text = text.replace("\r\n", "\n")
    if "\r" in text:
        add(1, "lone_cr", "出现孤立的 CR 换行")
    if text and not text.endswith("\n"):
        add(text.count("\n") + 1, "final_newline", "文件末尾缺换行")
    if text.endswith("\n\n"):
        add(text.count("\n"), "final_newline", "文件末尾有多余空行")
    for lineno, line in enumerate(text.split("\n"), 1):
        if line != line.rstrip(" \t"):
            add(lineno, "trailing_ws", "行尾空白")
        indent = line[: len(line) - len(line.lstrip(" \t"))]
        if "\t" in indent:
            add(lineno, "tab_indent", "缩进使用 tab")
    try:
        tree = ast.parse(text)
    except SyntaxError as exc:
        add(exc.lineno or 1, "syntax", f"语法错误：{exc.msg}")
        return issues

    doc = ast.get_docstring(tree)
    if not doc:
        add(1, "module_docstring", "模块缺 docstring（先写这是什么、为什么）")

    has_code = any(not (isinstance(node, ast.Expr) and isinstance(getattr(node, "value", None), ast.Constant))
                   for node in tree.body)
    future = any(isinstance(node, ast.ImportFrom) and node.module == "__future__"
                 and any(alias.name == "annotations" for alias in node.names) for node in tree.body)
    if has_code and rel.startswith(("idiolect/", "tools/")) and not future:
        add(1, "future_annotations", "缺 `from __future__ import annotations`")

    if rel.startswith("idiolect/"):
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) \
                    and not node.name.startswith("_"):
                ndoc = ast.get_docstring(node)
                if not ndoc:
                    add(node.lineno, "public_docstring", f"公开的 {node.name} 缺 docstring")

    docstrings = [doc or ""]
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            docstrings.append(ast.get_docstring(node) or "")
    for d in docstrings:
        bad = sorted({ch for ch in d if ch in _TRADITIONAL_ONLY})
        if bad:
            add(1, "traditional_chars", f"docstring 出现繁体专用字 {''.join(bad)}")
            break

    for tok in tokenize.generate_tokens(io.StringIO(text).readline):
        if tok.type != tokenize.COMMENT:
            continue
        lineno, comment = tok.start[0], tok.string
        if lineno == 1 and comment.startswith("#!"):
            continue
        if not re.match(r"#(?: |$)", comment) and not comment.startswith("#:"):
            add(lineno, "comment_marker", "注释应以 `# ` 开头")
        body = comment.lstrip("#").strip()
        bad = sorted({ch for ch in body if ch in _TRADITIONAL_ONLY})
        if bad:
            add(lineno, "traditional_chars", f"注释出现繁体专用字 {''.join(bad)}")
    return issues


def main(argv=None) -> int:
    """Run the command and return its exit code."""
    ap = argparse.ArgumentParser(description="代码风格与注释风格门禁（标准库）")
    ap.add_argument("paths", nargs="*", help="只检查这些文件/目录（默认全仓库）")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    files = iter_files(args.paths)
    issues = [issue for path in files for issue in check_file(path)]
    if args.json:
        print(json.dumps({"files": len(files), "issues": issues}, ensure_ascii=False, indent=2))
    else:
        for issue in issues:
            print(f"{issue['file']}:{issue['line']}: {issue['code']} {issue['message']}")
        counts: dict[str, int] = {}
        for issue in issues:
            counts[issue["code"]] = counts.get(issue["code"], 0) + 1
        verdict = "PASS" if not issues else "FAIL"
        print(f"[style_gate] {verdict}：{len(files)} 个文件，违规 {len(issues)}" + (f" {counts}" if counts else ""))
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
