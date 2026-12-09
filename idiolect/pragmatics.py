"""Detect observable Chinese and English conversational register patterns."""
from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass

from .packs import resolve_actor


@dataclass(frozen=True)
class PragmaticsConfig:
    """Supply domain vocabulary, permitted presence phrases and a detection locale."""

    concrete_lexicon: tuple[str, ...] = ()
    presence_whitelist: tuple[str, ...] = ()
    locale: str = "auto"


def actor_config(actor: str) -> PragmaticsConfig:
    """读取已加载角色的具体词表和豁免责语。"""
    match = resolve_actor(actor) if actor else None
    if not match:
        return PragmaticsConfig()
    pack, name = match
    allowed = getattr(pack, "presence_whitelist", getattr(pack, "presence_exemptions", ()))
    if isinstance(allowed, Mapping):
        allowed = allowed.get(name, ())
    elif callable(allowed):
        allowed = allowed(name)
    return PragmaticsConfig(tuple(pack.concrete_lexicon(name)), tuple(allowed))


_ZH_PRESENCE = re.compile(
    r"我(?:会|要|都|也|还)?(?:一直|永远)?都?在(?:这里|这儿|这|你身边|你身旁|呢|的|等你回来|等你)?"
    r"|我(?:会|要)?(?:一直|永远)?(?:陪伴?|陪着|守着|等着?)你"
    r"|我(?:会|要)?(?:一直|永远)?(?:留|呆)下来|我(?:不会|绝不|永远不会)(?:走|离开|丢下你)"
    r"|(?:别|不用|不要)(?:一个人|自己)(?:扛|撑|忍|憋|闷)着?|随叫随到|有呼必应"
    r"|(?:一直|永远)都?(?:在(?:这里|这儿|这|你身边|你身旁|的)|陪着?你|等着?你)"
)
_EN_PRESENCE = re.compile(
    r"\b(?:i(?:'m| am|'ll| will)(?: be)?(?: always)?(?: be)?(?: right)? "
    r"(?:here(?: for you| by your side| with you)?|by your side|there for you|with you)"
    r"|you (?:don't|do not) have to (?:carry|face|handle) (?:this|it) alone)\b", re.I
)
# Unexplained residue can be a concrete noun or action, even in a domain we have never seen.
_PRESENCE_FILLER = re.compile(
    r"[\W_]+|(?:不管怎样|无论如何|别担心|我不挂|陪着你|陪你|一直|永远|真的|呢|的|哦|呀|啊|啦|吧|着|了)"
    r"|\b(?:always|forever|no matter what|remember|just know that|don't worry|and)\b", re.I
)
_ZH_REF = re.compile(r"你(?:刚才说的|刚说的|说的|这句话|那句话|这话|这句)|这(?:句话|个词|句)|那(?:两句话|句话)")
_ZH_EVAL = re.compile(r"听懂|听明白|很重|很轻|会喜欢|说得|像在|混过去|不是那个意思|好听话|漂亮话|绕|交代后事|连在一起")
_ZH_RULES = {
    "meta_comment": re.compile(r"别以为.{0,12}就能?(?:混|糊弄|蒙|骗|过去)|(?:这|那)是个(?:很|非常)?好的问题"),
    "mind_reading": re.compile(
        r"你(?:其实|心里|内心|本质上|说到底).{0,8}(?:想|怕|担心|希望|知道|扛|逃避|难过|害怕|在意|不敢|孤独|委屈|很累)"
        r"|你(?:是|在)(?:自己)?(?:扛|撑|忍|憋|逃避|不敢|害怕|怕)|你(?:也)?把[我他她]当成很?重要的人"
        r"|你(?:想要|不想要|真正想)(?!什么|啥).{0,8}|心意我(?:收到|领)了"),
    "aphorism": re.compile(r"[你我][扛背担受]一半[，,]?[你我][扛背担受]一半|一人一半|你不.{1,8}[，,]我也?不.{1,10}"
                           r"|我?不知道.{0,10}[，,](?:只是|但是|可是?).{1,14}"),
    "customer_service": re.compile(r"有(?:什么|啥)我?(?:可以|能)[帮为][你您]|(?:随时|有事)都?(?:可以)?[找叫喊]我"
                                   r"|请?放心|相信我|我(?:完全)?(?:理解|明白)你的(?:感受|心情)"),
    "ungrounded_sensory_claim": re.compile(r"我(?:能)?看到你(?!的?(?:消息|邮件|问题|留言|回复|文字|文件|名字))"
                                          r"|你(?:穿着?|长得|看起来|脸上|身上)"),
}
_EN_RULES = {
    "meta_comment": re.compile(r"\b(?:that(?:'s| is)|this is|what) (?:such )?an? (?:really |very )?"
                               r"(?:thoughtful|profound|great|meaningful|excellent|insightful) "
                               r"(?:question|thing to say|observation|point)\b"
                               r"|\bthank you for sharing (?:those|these|your) words\b"
                               r"|\bdon't think (?:saying|calling it) .{1,30} (?:will |can )?fool(?:s)? me\b", re.I),
    "mind_reading": re.compile(r"\b(?:what you(?:'re| are) really feeling is|deep down[,]? you (?:know|want|fear)"
                               r"|you(?:'re| are) secretly (?:trying to|hoping to|afraid of))\b", re.I),
    "aphorism": re.compile(r"\b(?:it(?:'s| is) not about .+?[,—–-]\s*it(?:'s| is) about .+"
                           r"|it (?:isn't|is not) just .+?\s*[,—–-]\s*it(?:'s| is) .+"
                           r"|^half [^,]+,\s*half .+)$", re.I),
    "customer_service": re.compile(r"\bi (?:completely |fully )?understand how you feel\b|\brest assured\b"
                                   r"|\bplease (?:don't|do not) hesitate to reach out\b"
                                   r"|\bis there anything else i can help you with\b", re.I),
    "ungrounded_sensory_claim": re.compile(r"\bi (?:can )?see you (?:looking|wearing|sitting|standing|smiling)\b"
                                          r"|\blooking at your face (?:right )?now\b", re.I),
}
_SENSORY_SOURCE = re.compile(r"(?:照片|相片|视频|镜头)(?:中|上|里)|(?:从|看着)(?:你发的)?(?:照片|视频)"
                            r"|\b(?:in|from|on) (?:the |your |this )?(?:photo(?:graph)?|image|video|webcam)\b", re.I)
_SENTENCE = re.compile(r"[^。！？!?.\n]+[。！？!?.]*")
_QUESTION = re.compile(r"(?:什么|啥|吗|么|如何)[^。！？]{0,4}[。！]?$")
_MEASUREMENT = re.compile(r"\d|\b(?:cups?|grams?|litres?|liters?|inches|meters?|minutes?)\b", re.I)


def _phrase(text: str) -> str:
    return text.strip(" \t\r\n。！？!?.,…~～").replace("’", "'").casefold()


def _presence(sentence, pattern, config):
    match = pattern.search(sentence)
    if not match:
        return None
    if any(_phrase(term) in {_phrase(sentence), _phrase(match[0])} for term in config.presence_whitelist):
        return None
    residue = sentence[:match.start()] + " " + sentence[match.end():]
    if any(term and term.casefold() in residue.casefold() for term in config.concrete_lexicon):
        return None
    if not _PRESENCE_FILLER.sub("", residue):
        return match
    return None


def _sentence_hits(sentence, config, locale):
    question = sentence.endswith(("?", "？")) or bool(_QUESTION.search(sentence))
    for language, presence, rules in (("zh", _ZH_PRESENCE, _ZH_RULES), ("en", _EN_PRESENCE, _EN_RULES)):
        if locale not in {"auto", language}:
            continue
        if not question:
            match = _presence(sentence, presence, config)
            if match:
                yield "presence_declaration", match
            if language == "zh" and (ref := _ZH_REF.search(sentence)) and _ZH_EVAL.search(sentence):
                yield "meta_comment", ref
        for rule, pattern in rules.items():
            if question and rule != "customer_service":
                continue
            for match in pattern.finditer(sentence):
                if rule == "ungrounded_sensory_claim" and _SENSORY_SOURCE.search(sentence):
                    continue
                if rule == "aphorism" and (_MEASUREMENT.search(sentence) or
                        any(t and t.casefold() in sentence.casefold() for t in config.concrete_lexicon)):
                    continue
                yield rule, match


def detect(text: str, actor: str = "", config: PragmaticsConfig | None = None) -> dict[str, list[str]]:
    """Return rule names and short matched spans, scoped to individual sentences."""
    config = config if config is not None else actor_config(actor)
    locale = config.locale.lower().split("-")[0]
    if locale not in {"zh", "en", "auto"}:
        raise ValueError("locale must be auto, zh or en")
    hits: dict[str, list[str]] = {}
    for part in _SENTENCE.finditer(text or ""):
        original = part[0].strip()
        for rule, match in _sentence_hits(original.replace("’", "'"), config, locale):
            hits.setdefault(rule, []).append(original[match.start():match.end()][:36])
    return hits
