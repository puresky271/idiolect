"""Resolve the evaluation clock and print shell overrides."""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

JST = timezone(timedelta(hours=9))

# 默认 mock 时刻：白天、非睡眠、非深夜场景
DEFAULT_MOCK_ISO = "2026-09-12T15:00:00+09:00"

DEFAULT_EVAL_NOW = DEFAULT_MOCK_ISO

ENV_VAR = "IDIOLECT_MOCK_NOW"

_REAL_TOKENS = {"real", "now", "off", "0", "false", "no"}


def parse_spec(spec: str) -> datetime | None:
    """把 spec 解析成 JST datetime；`real`/空 等返回 None（= 用真实时钟）。"""
    raw = str(spec or "").strip()
    if not raw or raw.lower() in _REAL_TOKENS:
        return None
    text = raw[:-1] + "+00:00" if raw.endswith("Z") else raw
    try:
        dt = datetime.fromisoformat(text)
    except ValueError as exc:
        raise ValueError(
            f"{ENV_VAR}={spec!r} 不是合法 ISO 8601 时间（例：2026-09-12T15:00:00+09:00）"
        ) from exc
    return dt.replace(tzinfo=JST) if dt.tzinfo is None else dt.astimezone(JST)


def is_mocked() -> bool:
    """当前是否处于 mock（pinned）时间。未设置 env = 默认 mock，返回 True。"""
    spec = os.environ.get(ENV_VAR, "").strip()
    return True if not spec else parse_spec(spec) is not None


def real_now() -> datetime:
    """Return the current time in Japan."""
    return datetime.now(JST)


def mock_now() -> datetime:
    """当前生效的「现在」（JST，带时区）。

    默认返回固定的 mock 白天时刻；`IDIOLECT_MOCK_NOW=real` 时才返回真实时间。
    """
    spec = os.environ.get(ENV_VAR, "").strip()
    pinned = parse_spec(spec) if spec else parse_spec(DEFAULT_MOCK_ISO)
    return pinned if pinned is not None else real_now()


def describe() -> str:
    """Describe the active evaluation clock."""
    spec = os.environ.get(ENV_VAR, "").strip()
    dt = mock_now()
    if not spec:
        return f"mock {dt.isoformat()}（默认；{ENV_VAR} 未设置）"
    if parse_spec(spec) is None:
        return f"REAL {dt.isoformat()}（{ENV_VAR}={spec}）——评测不要用"
    return f"mock {dt.isoformat()}（{ENV_VAR}={spec}）"


def clock_info() -> dict:
    """Return the effective timestamp and whether it is pinned."""
    return {"now": mock_now().isoformat(), "mocked": is_mocked()}


def main(argv=None) -> int:
    """Run the command and return its exit code."""
    import argparse

    ap = argparse.ArgumentParser(
        description="mock 时钟（评测统一时间源）",
        epilog="注意：--set / --real / --shell 只**打印**要设的环境变量，"
               "不会改变当前 shell（子进程改不了父进程的环境）。把那一行贴进 shell 才生效。")
    group = ap.add_mutually_exclusive_group()
    group.add_argument("--set", dest="set_iso", default="", help="pinned 时刻（ISO 8601）")
    group.add_argument("--real", action="store_true", help="改用真实时钟（不要跑评测）")
    group.add_argument("--shell", action="store_true", help="打印可直接 set 的环境变量行")
    args = ap.parse_args(argv)

    if args.real:
        print(f"$env:{ENV_VAR} = 'real'")
        print("[warn] 真实时钟下跑出来的数字不能与 mock 批次比较："
              "时段会变成隐藏变量（见 docs/voice-evaluation.md 第 7 节）。")
    elif args.set_iso:
        parse_spec(args.set_iso)  # 校验
        print(f"$env:{ENV_VAR} = '{args.set_iso}'")
    elif args.shell:
        print(f"$env:{ENV_VAR} = '{DEFAULT_MOCK_ISO}'")

    print(f"当前生效：{describe()}")
    if args.set_iso or args.real or args.shell:
        print("        （上面那行是给 shell 用的；本进程没有改变它）")
    return 0


__all__ = ["DEFAULT_EVAL_NOW", "clock_info", "DEFAULT_MOCK_ISO", "ENV_VAR", "JST", "describe", "is_mocked", "mock_now",
           "parse_spec", "real_now"]

if __name__ == "__main__":
    raise SystemExit(main())
