"""验证工具子命令可以在无扩展依赖的环境里查看帮助。"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path


def test_tool_help_without_optional_dependencies():
    """即使没有领域数据或第三方依赖，帮助也应成功且不写文件。"""
    script = """
import os, sys, tempfile
with tempfile.TemporaryDirectory() as empty:
    os.environ['IDIOLECT_DATA_DIR'] = empty
    os.environ['IDIOLECT_REPORT_DIR'] = empty
    from idiolect.__main__ import main
    for command in ('distill baseline', 'distill targets', 'probe run', 'score pool', 'score html'):
        try:
            main([*command.split(), '--help'])
        except SystemExit as exc:
            assert exc.code == 0, command
        else:
            raise AssertionError(command)
    assert not os.listdir(empty)
assert not any(name.startswith('idiolect_pack_mygo') for name in sys.modules)
"""
    subprocess.run([sys.executable, "-X", "utf8", "-S", "-c", script],
                   cwd=Path(__file__).resolve().parents[1], check=True)


def test_root_tools_directory_removed():
    """Legacy root tools/ scripts have been fully internalized into idiolect/ and packs/."""
    assert not (Path(__file__).resolve().parents[1] / "tools").exists()
