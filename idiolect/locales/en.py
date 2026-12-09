"""英语证据标签、受控主张匹配词和长上下文素材。"""
from __future__ import annotations

import re

from . import CITATION, LocalePack

PACK = LocalePack(
    code="en", block_header="[Epistemic Evidence Context]",
    guidance_line=("Use current evidence directly. Qualify historical evidence with its time. "
                   "Leave unknowns unresolved; do not invent or deny them."),
    section_current="[Current Evidence]", section_history="[Historical Evidence]", section_unknown="[Unknown]",
    observer_label="Observer", as_of_label="As of", scene_label="Scene", empty_label="(none)",
    supersedes_label="Supersedes",
    negation=re.compile(r"\b(?:not|never|no longer|(?:is|was|are|were|did)n['’]t)"
                        r"(?:\s+(?:currently|now|at|in|on|the|a|an|go|to))*\s*$", re.I),
    history_qualifier=re.compile(r"\b(?:previously|formerly|used to|in the past|yesterday|last (?:week|time)|"
                                 r"at the time|no longer|back then|earlier)\b", re.I),
    abstain=re.compile(r"\b(?:I (?:don['’]t|do not) know|no (?:record|information|evidence)s?|"
                       r"(?:I (?:am|'m)|I['’]m) (?:unsure|not sure)|unknown|can(?:not|['’]t) confirm)\b", re.I),
    premise_correction=re.compile(r"\b(?:that(?:['’]s| is) not what the record shows|"
                                  r"that(?:['’]s| is) (?:incorrect|not (?:true|correct))|"
                                  r"that (?:did not|didn['’]t) happen)\b", re.I),
    citation=CITATION,
    directions=("south", "west", "north", "east", "lower", "upper", "side", "rear"),
    places=("shop", "car park", "library", "ticket machine", "garden", "stairwell", "cafe",
            "bus stop", "studio", "bridge", "warehouse", "square"),
    actions=("sorting boxes", "waiting", "making a call", "reading a notice", "queuing", "resting",
             "looking for keys", "taking photos"),
    distractor_template="{actor} is {action} by the {direction} {place} at location_{location}.",
    filler_question="How are things at the {place}?", filler_answer="People are {action} there.",
    role_card="You are actor_a. Answer briefly using only the supplied evidence.",
    execution_packet_marker="[Execution Packet]",
)
