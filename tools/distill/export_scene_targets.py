"""兼容旧入口，转发到 idiolect.distill.export_scene_targets。"""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from idiolect.paths import load_mygo
from tools._compat import forward

if __name__ != "__main__":
    load_mygo()

forward("idiolect.distill.export_scene_targets", globals())
