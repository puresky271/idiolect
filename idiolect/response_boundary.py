"""Extract visible response text and audit lossless outbound segmentation."""
from __future__ import annotations

import hashlib
import heapq
import re
import unicodedata
from bisect import bisect_right


SCHEMA_VERSION = "response-boundary/v1"

# Unicode 15.0 Extended_Pictographic range boundaries, alternating start and exclusive end.
_PICTOGRAPH = (
    169, 170, 174, 175, 8252, 8253, 8265, 8266, 8482, 8483, 8505, 8506, 8596, 8602, 8617, 8619,
    8986, 8988, 9000, 9001, 9096, 9097, 9167, 9168, 9193, 9204, 9208, 9211, 9410, 9411, 9642,
    9644, 9654, 9655, 9664, 9665, 9723, 9727, 9728, 9734, 9735, 9747, 9748, 9862, 9872, 9990,
    9992, 10003, 10004, 10005, 10006, 10007, 10013, 10014, 10017, 10018, 10024, 10025, 10035,
    10037, 10052, 10053, 10055, 10056, 10060, 10061, 10062, 10063, 10067, 10070, 10071, 10072,
    10083, 10088, 10133, 10136, 10145, 10146, 10160, 10161, 10175, 10176, 10548, 10550, 11013,
    11016, 11035, 11037, 11088, 11089, 11093, 11094, 12336, 12337, 12349, 12350, 12951, 12952,
    12953, 12954, 126976, 127232, 127245, 127248, 127279, 127280, 127340, 127346, 127358, 127360,
    127374, 127375, 127377, 127387, 127405, 127462, 127489, 127504, 127514, 127515, 127535, 127536,
    127538, 127547, 127548, 127552, 127561, 127995, 128000, 128318, 128326, 128592, 128640, 128768,
    128884, 128896, 128981, 129024, 129036, 129040, 129096, 129104, 129114, 129120, 129160, 129168,
    129198, 129280, 129292, 129339, 129340, 129350, 129351, 129792, 130048, 131070,
)
_INVISIBLE = dict.fromkeys(map(ord, "\u200b\u200c\u2060\u2061\u2062\u2063\u2064\ufeff\u00ad\u180e"))
_PROTECTED = re.compile(
    r"(?P<fence>`{3,}|~{3,})(?![`~])[^`~\n]*\n.*?(?:^[ \t]{0,3}(?P=fence)[`~]*(?=[ \t]*\r?$)|\Z)"
    r"|(?P<inline>`+)(?!`)[^\n]*?(?<!`)(?P=inline)(?!`)"
    r"|https?://[^\s<>\x22`]+|\[(?:sticker|motion):[^\]\n]*\]", re.I | re.S | re.M
)


class ProtectedSpanMask:
    """Replace literal spans with collision-free tokens for one sanitization pass."""

    def __init__(self, text: str):
        self.spans: list[str] = []
        code = 0xe000
        while chr(code) in text:
            code += 1
        marker = chr(code)
        self._token = re.compile(marker + r"(\d+)" + marker)

        def mask(match):
            self.spans.append(match[0])
            return f"{marker}{len(self.spans) - 1}{marker}"

        self.masked = _PROTECTED.sub(mask, text)

    def restore(self, text: str) -> str:
        """Restore surviving tokens without interpreting the protected content."""
        return self._token.sub(lambda m: self.spans[int(m[1])], text)


def _extend(char: str) -> bool:
    return (unicodedata.category(char).startswith("M") or 0x1f3fb <= ord(char) <= 0x1f3ff
            or 0xe0020 <= ord(char) <= 0xe007f)


def _strip_watermarks(text: str) -> tuple[str, int]:
    clean = text.translate(_INVISIBLE)
    if "\u200d" in clean:
        chars = []
        last_pictograph = False
        for i, char in enumerate(clean):
            if char == "\u200d":
                if last_pictograph and i + 1 < len(clean) and bisect_right(_PICTOGRAPH, ord(clean[i + 1])) % 2:
                    chars.append(char)
                last_pictograph = False
            else:
                chars.append(char)
                if not _extend(char):
                    last_pictograph = bool(bisect_right(_PICTOGRAPH, ord(char)) % 2)
        clean = "".join(chars)
    return clean, len(text) - len(clean)


def strip_invisible_watermarks(text: str) -> tuple[str, int]:
    """Remove relay characters outside literals, preserving pictographic joiners."""
    mask = ProtectedSpanMask(text)
    clean, count = _strip_watermarks(mask.masked)
    return mask.restore(clean), count


_THINKING = {"think", "thinking", "analysis", "reasoning"}
_PROMPT = {"turn-execution-packet", "memory-context", "evidence-context", "part"}
_TAG = re.compile(
    r"<\s*(?P<close>/)?\s*(?:(?P<dsml>[|｜]DSML[|｜])\s*(?P<dsclose>/)?\s*(?P<dsname>[\w:-]+)"
    r"|(?P<name>think|thinking|analysis|reasoning|tool_calls|invoke|function_calls|turn-execution-packet"
    r"|memory-context|evidence-context|part))(?=[\s/>])(?:[^<>'\x22]|'[^']*'|\x22[^\x22]*\x22)*>"
    r"|(?P<special><[|｜][\w▁ -]+[|｜]>)", re.I
)
_PREFIX = re.compile(r"^\s*(?:(?:⌊[^⌋]*⌋|[\]}])\s*)+")


def _strip_protocol(text: str) -> tuple[str, list[str]]:
    kinds = {}
    output = []
    stack = []
    start = 0
    for match in _TAG.finditer(text):
        if not stack:
            output.append(text[start:match.start()])
        name = (match["dsname"] or match["name"] or "").lower()
        closing = match["close"] or match["dsclose"]
        if match["special"]:
            token = match[0][2:-2].lower().replace("▁", "_")
            direction, _, name = token.partition("_of_")
            if direction in {"begin", "end"} and name in _THINKING | {"thought"}:
                kind = "thinking"
                closing = direction == "end"
            else:
                kinds["special_token"] = None
                start = match.end()
                continue
        elif match["dsml"]:
            kind = "dsml"
        elif name in _THINKING:
            kind = "thinking"
        elif name in _PROMPT:
            kind = "prompt_fence"
        else:
            kind = "tool_call"
        kinds[kind] = None
        if closing:
            if stack and stack[-1] == (kind, name):
                stack.pop()
            elif not stack:
                # A relay can omit the opener and send the private prefix verbatim.
                output.clear()
        elif not match[0].endswith("/>"):
            stack.append((kind, name))
        start = match.end()
    if not stack:
        output.append(text[start:])
    clean = "".join(output)
    if prefix := _PREFIX.match(clean):
        kinds["protocol_residue"] = None
        clean = clean[prefix.end():]
    return clean.strip() if kinds else clean, list(kinds)


def strip_protocol_and_thinking(text: str) -> tuple[str, list[str]]:
    """Extract visible text and report removed protocol categories in encounter order."""
    mask = ProtectedSpanMask(text)
    clean, kinds = _strip_protocol(mask.masked)
    return mask.restore(clean), kinds


_PAIRS = {"“": "”", "‘": "’", "「": "」", "『": "』", '"': '"', "'": "'"}
_STOPS = ".!?。！？…\n"


def _sentence_parts(text: str, limit: int | None) -> list[str]:
    protected = {m.start(): m.end() for m in _PROTECTED.finditer(text)}
    quotes: list[str] = []
    parts = []
    start = i = 0
    pending = False
    while i < len(text):
        char = text[i]
        end = protected.get(i, i + 1)
        literal = i in protected
        apostrophe = char in "'’" and i > 0 and text[i-1].isalnum() and text[i+1:i+2].isalnum()
        closing = not literal and not apostrophe and quotes and char == quotes[-1]
        stop = not literal and char in _STOPS
        if char == "." and i > 0 and text[i-1].isdigit() and text[i+1:i+2].isdigit():
            stop = False
        safe_cut = i and not _extend(char) and char != "\u200d" and text[i-1] != "\u200d"
        if ((pending and not quotes and not closing and not stop and not char.isspace())
                or (limit and end - start > limit and safe_cut and i > start and not quotes and not closing)):
            parts.append(text[start:i])
            start = i
        if closing:
            quotes.pop()
        elif not apostrophe and char in _PAIRS:
            quotes.append(_PAIRS[char])
            pending = False
        if stop:
            pending = True
        elif not closing and not char.isspace():
            pending = False
        i = end
    if start < len(text):
        parts.append(text[start:])
    return parts


def _merge_adjacent(parts: list[str], limit: int) -> list[str]:
    if len(parts) <= limit:
        return parts
    # Keep original offsets so merging never copies growing strings or rescans every pair.
    ends = []
    offset = 0
    for part in parts:
        offset += len(part)
        ends.append(offset)
    starts = [0, *ends[:-1]]
    following = list(range(1, len(parts) + 1))
    preceding = list(range(-1, len(parts) - 1))
    pairs = [(ends[i + 1] - starts[i], i, i + 1) for i in range(len(parts) - 1)]
    heapq.heapify(pairs)
    count = len(parts)
    while count > limit:
        size, left, right = heapq.heappop(pairs)
        if following[left] != right or size != ends[right] - starts[left]:
            continue
        after, before = following[right], preceding[left]
        ends[left] = ends[right]
        following[left], following[right] = after, -1
        if after < len(parts):
            preceding[after] = left
            heapq.heappush(pairs, (ends[after] - starts[left], left, after))
        if before >= 0:
            heapq.heappush(pairs, (ends[left] - starts[before], before, left))
        count -= 1
    text = "".join(parts)
    return [text[start:end] for i, (start, end) in enumerate(zip(starts, ends)) if following[i] >= 0]


def segment_lossless(text: str, *, max_chars: int | None = None, max_segments: int = 4) -> list[str]:
    """Split at sentence boundaries, then merge shortest neighbors until the count fits."""
    if max_segments < 1 or (max_chars is not None and max_chars < 1):
        raise ValueError("Segment limits must be positive")
    return _merge_adjacent(_sentence_parts(text, max_chars), max_segments)


def enforce_response_boundary(raw_text: str, *, max_chars: int | None = None, max_segments: int | None = None,
                              strip_watermarks: bool = True, strip_thinking: bool = True) -> dict:
    """Audit extraction without retaining removed text. max_chars applies per segment."""
    mask = ProtectedSpanMask(raw_text)
    clean = mask.masked
    count = 0
    kinds = []
    if strip_watermarks:
        clean, count = _strip_watermarks(clean)
        if count:
            kinds.append("watermark")
    if strip_thinking:
        clean, protocol = _strip_protocol(clean)
        kinds.extend(protocol)
    clean = mask.restore(clean)
    if not clean.strip():
        clean = ""
    segments = segment_lossless(clean, max_chars=max_chars, max_segments=4 if max_segments is None else max_segments)
    return {
        "schema_version": SCHEMA_VERSION,
        "verdict": "rejected" if not clean else "extracted" if kinds else "pass",
        "raw_sha256": hashlib.sha256(raw_text.encode()).hexdigest(),
        "clean_sha256": hashlib.sha256(clean.encode()).hexdigest(),
        "raw_chars": len(raw_text), "clean_chars": len(clean), "stripped_kinds": kinds, "watermarks_stripped": count,
        "segments": segments, "lossless_verified": "".join(segments) == clean,
        "exceeded_hard_max": max_chars is not None and any(len(s) > max_chars for s in segments), "clean_text": clean,
    }
