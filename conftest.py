"""让 `pytest` 在仓库根把本仓库挂上 sys.path（测试里直接 import idiolect.*）。"""
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

import pytest

from idiolect.packs import active_packs_context, list_packs, load_pack_dir

# Allow test collection to import pack internals without registering a provider.
sys.path.append(str(_ROOT / "packs/mygo"))


@pytest.fixture
def mygo_pack():
    """Scope the optional pack to an explicitly marked legacy test."""
    with active_packs_context(list_packs()):
        yield load_pack_dir(_ROOT / "packs/mygo")
