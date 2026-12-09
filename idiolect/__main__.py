"""Command-line access to active packs, prompt assembly and offline evaluation."""
from __future__ import annotations

import argparse
from importlib import import_module
import os
import sys

from pathlib import Path

from .packs import PackNotLoadedError, get_pack, list_packs, load_pack_dir, require_actor
from .assemble import LAYER_ORDER, build_messages, build_system_prompt, layer_sizes
from .registry import postprocess_reply


def _cmd_list() -> int:
    for pack in list_packs():
        print(f"{pack.pack_id}: {', '.join(pack.actors())}")
    if not list_packs():
        print("Load a domain pack with --pack-dir <path>", file=sys.stderr)
        return 2
    return 0


def _cmd_prompt(args: argparse.Namespace) -> int:
    pack, char = require_actor(args.char)
    if args.layers is not None:
        wanted = {k.strip() for k in args.layers.split(",") if k.strip()}
        unknown = wanted.difference(LAYER_ORDER)
        if not wanted or unknown:
            print(f"无效的层选择：{args.layers!r}；可用：{','.join(LAYER_ORDER)}", file=sys.stderr)
            return 2
        from .scene_engine import isolated_session_state
        for key in LAYER_ORDER:
            if key in wanted:
                with isolated_session_state():
                    block = pack.build_system_prompt(char, args.text, layers=(key,),
                                                     include_turn_logic=not args.no_turn_logic)
                if block:
                    print(f"── {key} ──\n{block}\n")
        return 0
    system = build_system_prompt(
        char, args.text,
        include_turn_logic=not args.no_turn_logic)
    scene = pack.classify_scene(args.text, char)
    if scene:
        print(f"# 命中场景：{scene}\n", file=sys.stderr)
    print(system)
    return 0


def _cmd_sizes(args: argparse.Namespace) -> int:
    pack, char = require_actor(args.char)
    sizes = layer_sizes(char, args.text)
    for key in LAYER_ORDER:
        print(f"{key:<14}{sizes.get(key, 0):>8} 字")
    print(f"{'合计':<14}{sum(sizes.values()):>8} 字")
    return 0


def _cmd_showcase(args: argparse.Namespace) -> int:
    """Show the scene and layer budget for each active actor."""
    if not list_packs():
        return _cmd_list()
    for pack in list_packs():
        for char in pack.actors():
            scene = pack.classify_scene(args.text, char)
            print(f"{pack.pack_id}/{char}  {scene or '-'}  {sum(layer_sizes(char, args.text).values())} 字")
    return 0


def _cmd_chat(args: argparse.Namespace) -> int:
    pack, char = require_actor(args.char)
    from ._completion import complete
    api_key = os.environ.get("LLM_API_KEY", "").strip()
    base_url = os.environ.get("LLM_BASE_URL", "").strip()
    model = os.environ.get("LLM_MODEL", "").strip()
    if not (api_key and base_url and model):
        print("请先设置环境变量 LLM_API_KEY / LLM_BASE_URL / LLM_MODEL", file=sys.stderr)
        return 2

    messages = build_messages(char, args.text)
    raw, _ = complete(base_url, api_key, model=model, messages=messages, temperature=args.temperature,
                      max_tokens=args.max_tokens)
    from .response_boundary import enforce_response_boundary

    boundary = enforce_response_boundary(raw)
    if boundary["verdict"] == "rejected":
        reasons = ", ".join(boundary["stripped_kinds"] or ["empty"])
        print(f"回复被出站边界拒绝（{reasons}）", file=sys.stderr)
        return 1
    cleaned = postprocess_reply(char, boundary["clean_text"])
    print(cleaned["text"])
    violations = cleaned.get("violations") or {}
    if violations:
        print(f"\n# voice_check 修过 {len(violations)} 处：{violations}", file=sys.stderr)
    return 0


def _main(argv: list[str] | None = None) -> int:
    """解析命令行并分派到对应子命令；返回进程退出码。"""
    parser = argparse.ArgumentParser(
        prog="python -m idiolect",
        description="Assemble prompts and evaluate domain packs")
    loader = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
    loader.add_argument("--pack-dir", action="append", default=[], metavar="PATH")
    options, argv = loader.parse_known_args(argv)
    for path in options.pack_dir:
        load_pack_dir(path)
    parser.add_argument("--pack-dir", metavar="PATH", help="Load a domain pack (repeatable)")
    sub = parser.add_subparsers(dest="cmd")

    commands = {
        "doctor": "gates.doctor",
        "serve": "studio_server",
        "clock": "clock",
        "gate": {"style": "gates.style_gate", "meta": "gates.meta_gate", "oob": "gates.oob_check",
                 "evidence": "gates.evidence_check", "accept": "gates.accept_check"},
        "dump": {"prompt": "gates.dump", "workspace": "gates.dump_workspace"},
        "distill": {
            "targets": "distill.export_targets", "scene-targets": "distill.export_scene_targets",
            "profiles": "distill.export_profiles", "baseline": "distill.scene_char_baseline",
            "tics": "distill.tic_profile", "stats": "distill.scene_stats",
            "analyze": "distill.analyze_corpus", "verify-triggers": "distill.verify_triggers",
        },
        "probe": {
            "run": "probe.probe_runner", "oob": "probe.oob_probe", "multiturn": "probe.multiturn_probe",
            "fixtures": "probe.make_fixtures", "coverage": "probe.scene_coverage",
        },
        "score": {
            "report": "score.probe_report", "distill": "score.scene_distill", "html": "score.report_html",
            "blind": "score.ab_blind", "power": "score.power_calc", "pool": "score._pool_arms",
            "copy-audit": "score._copy_audit", "repeat-rate": "score._repeat_rate",
        },
    }
    for command, target in commands.items():
        group = sub.add_parser(command)
        if isinstance(target, dict):
            actions = group.add_subparsers(dest="action", required=True)
            for action, module in target.items():
                actions.add_parser(action)
                if argv[:2] == [command, action]:
                    return import_module(f".{module}", __package__).main(argv[2:])
        elif argv[:1] == [command]:
            return import_module(f".{target}", __package__).main(argv[1:])

    p_pack = sub.add_parser("pack", help="List, inspect or validate domain packs")
    actions = p_pack.add_subparsers(dest="action", required=True)
    actions.add_parser("list")
    for action in ("info", "validate"):
        actions.add_parser(action).add_argument("pack", help="Pack ID or directory")
    sub.add_parser("list", help="列出内置示例角色")

    p_prompt = sub.add_parser("prompt", help="打印装配出的完整 system prompt")
    p_prompt.add_argument("char")
    p_prompt.add_argument("text")
    p_prompt.add_argument("--layers", default=None,
                          help="只打印指定层，逗号分隔（canon,voice,style_target,turn_logic）")
    p_prompt.add_argument("--no-turn-logic", action="store_true", help="不注入本轮场景指引")

    p_sizes = sub.add_parser("sizes", help="打印四层各自的字符数")
    p_sizes.add_argument("char")
    p_sizes.add_argument("text")

    p_showcase = sub.add_parser("showcase", help="并排查看已加载角色的场景与层预算（不调用模型）")
    p_showcase.add_argument("text")

    p_chat = sub.add_parser("chat", help="走 OpenAI 兼容端点真实对话一轮")
    p_chat.add_argument("char")
    p_chat.add_argument("text")
    p_chat.add_argument("--temperature", type=float, default=0.75)
    p_chat.add_argument("--max-tokens", type=int, default=420)

    from .evals.cli import HANDLERS, register
    register(sub)

    args = parser.parse_args(argv)
    if args.cmd == "pack":
        if args.action == "list":
            return _cmd_list()
        pack = load_pack_dir(args.pack) if Path(args.pack).is_dir() else get_pack(args.pack)
        if args.action == "validate":
            from .evals.suites import load_responses, load_suite
            files = pack.benchmarks()
            suites = {s.suite_id: s for s in (load_suite(str(path)) for path in files.values()
                                              if ".replay." not in path.name)}
            for path in files.values():
                if ".replay." in path.name:
                    suite = suites[path.name.split(".replay.")[0]]
                    replay = load_responses(str(path), suite)
                    if replay.issues or replay.suite_id != suite.suite_id or replay.suite_sha256 != suite.sha256:
                        raise ValueError(f"Invalid or stale replay: {path.name}")
            for actor in pack.actors():
                if not pack.has_actor(actor) or not pack.build_system_prompt(actor, ""):
                    raise ValueError(f"Invalid actor: {actor}")
        print(f"{pack.pack_id} {pack.version} ({pack.locale}) {pack.description}")
        print(", ".join(pack.actors()))
        if args.action == "info":
            origin = getattr(pack, "source_path", None) or getattr(sys.modules.get(type(pack).__module__),
                                                                   "__file__", None)
            if origin:
                print(f"source_path: {origin}")
        print(pack.source_digest())
        return 0
    if args.cmd in HANDLERS:
        return HANDLERS[args.cmd](args)
    if args.cmd == "list":
        return _cmd_list()
    if args.cmd == "prompt":
        return _cmd_prompt(args)
    if args.cmd == "sizes":
        return _cmd_sizes(args)
    if args.cmd == "showcase":
        return _cmd_showcase(args)
    if args.cmd == "chat":
        return _cmd_chat(args)
    parser.print_help()
    return 0


def main(argv: list[str] | None = None) -> int:
    """Dispatch a CLI command and report pack resolution errors without a traceback."""
    try:
        return _main(argv)
    except (PackNotLoadedError, KeyError, ValueError, OSError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
