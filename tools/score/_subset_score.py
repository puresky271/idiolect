"""兼容旧入口，转发到 idiolect.score._subset_score。"""
from __future__ import annotations

import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from tools._compat import forward

forward("idiolect.score._subset_score", globals())
