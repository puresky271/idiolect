"""Check actor-visible prompt layers for leaked evaluation terminology."""
from __future__ import annotations

import argparse
from importlib import import_module

from idiolect.assemble import LAYER_ORDER, build_system_prompt
from idiolect.clock import mock_now
from idiolect.evals.suites import load_suite
from idiolect.packs import list_packs
from idiolect.scene_engine import isolated_session_state
from .dump_turn_logic_gate import CASES


# HARD：语料/统计/方法论 词汇 —— 角色绝不该看到「有人在统计我」
META_HARD = [
    "语料", "实测", "专指", "lift", "金标准", "cn train", "蒸馏", "统计",
    "占比", "出现次数", "persona card", "子模块", "manifest", "基线", "中位",
]
# SOFT：只报告不失败 —— 这些词出现在「禁止说 X」的护栏里是合法的
META_SOFT = ["系统", "AI", "prompt", "模块", "角色卡"]

def _report(name: str, text: str) -> int:
    """扫描一段角色可见文本；有 HARD 命中就逐行打出来并返回 1。"""
    hits = [w for w in META_HARD if w in text]
    soft = [w for w in META_SOFT if w in text]
    if hits:
        print(f"[FAIL] {name} len={len(text)} 含元叙述：{hits}")
        for w in hits:
            for i, line in enumerate(text.splitlines()):
                if w in line:
                    print(f"        L{i}: {line.strip()[:110]}")
        return 1
    print(f"[ ok ] {name} len={len(text)}" + (f"  (soft: {soft})" if soft else ""))
    return 0


def scan_surfaces() -> int:
    """Scan each active actor and exercise scene-specific prompt layers."""
    bad = 0
    for pack in list_packs():
        examples = {}
        for path in pack.benchmarks().values():
            if ".replay." in path.name:
                continue
            for task in load_suite(str(path)).tasks:
                examples.setdefault(pack.canonicalize_name(task.actor), set()).add(task.user)
        for actor in pack.actors():
            messages = {"", *examples.get(actor, ())}
            if pack.pack_id == "mygo":
                api = pack.get_role_package(actor)
                voice = import_module(".voice", api.__package__)
                for attr in ("NICKNAME_RULE", "KNOWLEDGE_QA_POLICY", "QA_STYLE_LINE"):
                    bad += _report(f"{actor}/{attr}", getattr(voice, attr, ""))
                messages.update(text for text, fire, _ in CASES.get(actor, ()) if fire)
            for text in sorted(messages):
                layers = LAYER_ORDER if not text else ("style_target", "turn_logic")
                for layer in layers:
                    with isolated_session_state():
                        block = build_system_prompt(actor, text, layers=(layer,), session_id="meta", now=mock_now())
                    bad += _report(f"{pack.pack_id}/{actor}/{layer}", block)
    return bad


def main(argv=None) -> int:
    """Run the prompt metadata gate."""
    argparse.ArgumentParser(description=__doc__).parse_args(argv)
    bad = scan_surfaces()
    print("PASS" if not bad else f"FAIL x{bad}")
    return int(bool(bad))


if __name__ == "__main__":
    raise SystemExit(main())
