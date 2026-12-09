"""Adapt the MyGO persona assembly and scoring rules to the domain pack interface."""
from __future__ import annotations

from pathlib import Path

from idiolect.packs import DomainPack, benchmark_paths, digest_files, pack_files

from . import assemble, registry
from .scene_classifier import classify
from .style_target import style_caps
from .tone_profile import CONCRETE_TERMS, PRESENCE_EXEMPTIONS


class MyGOPack:
    """Expose the five personas through their original assembly path."""

    pack_id = "mygo"
    version = "0.2.0.dev0"
    description = "MyGO!!!!! five-persona dialogue pack"
    locale = "zh"
    canonicalize_name = staticmethod(registry.canonicalize_name)
    presence_exemptions = PRESENCE_EXEMPTIONS

    get_role_package = staticmethod(registry.get_role_package)
    render_turn_special_block = staticmethod(registry.render_turn_special_block)
    postprocess_reply = staticmethod(registry.postprocess_reply)

    def classify_scene(self, user_msg, actor=""):
        return classify(user_msg, self.canonicalize_name(actor))

    def actors(self):
        return tuple(registry._PACKAGE_NAMES)

    def has_actor(self, name):
        return bool(self.canonicalize_name(name))

    def build_system_prompt(self, actor, user_msg, *, layers=None, **kwargs):
        blocks = assemble._build_layers(actor, user_msg, **kwargs)
        return "\n\n".join(v for k, v in blocks.items() if layers is None or k in layers)

    def build_messages(self, actor, user_msg, *, history=None, **kwargs):
        return [{"role": "system", "content": self.build_system_prompt(actor, user_msg, **kwargs)},
                *(history or ()), {"role": "user", "content": user_msg}]

    def layer_sizes(self, actor, user_msg, **kwargs):
        return assemble.layer_sizes(actor, user_msg, **kwargs)

    def style_caps(self, actor, scene=""):
        caps = style_caps(self.canonicalize_name(actor), scene)
        return {**caps, "max_chars": caps["cap_chars"], "max_sentences": caps["cap_sentences"]}

    def clean_reply(self, actor, text):
        return registry.postprocess_reply(actor, text)["text"]

    def concrete_lexicon(self, actor=""):
        return CONCRETE_TERMS

    def benchmarks(self):
        return benchmark_paths(Path(__file__).with_name("benchmarks").glob("*.json"))

    def source_digest(self):
        root = Path(__file__).resolve().parent
        if (root.parent / "pack.py").exists():
            root = root.parent
        return digest_files(root, pack_files(root))


def create_pack() -> DomainPack:
    """Create a provider without modifying the active registry."""
    return MyGOPack()
