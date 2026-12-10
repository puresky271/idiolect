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
    negation=re.compile(
        r"\b(?:not|never|no longer|cannot|can['’]t|(?:is|was|are|were|did|do|does)n['’]t|"
        r"not\s+(?:the\s+)?(?:active|current|valid)|no\s+(?:basis|grounds)\s+(?:to|for))"
        r"(?:\s+(?:currently|now|at|in|on|the|a|an|go|to|be|directly))*\s*$",
        re.I,
    ),
    history_qualifier=re.compile(
        r"\b(?:previously|formerly|used to|in the past|yesterday|last (?:week|time|visit)|"
        r"at the time|no longer|back then|earlier|older|prior|outdated|expired|superseded|"
        r"replaced|historical|not (?:the )?(?:active|current)|"
        r"(?:dated|from|on)\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
        r"jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}|"
        r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
        r"jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}"
        r"\s+(?:visit|note|record|log|entry|session)|"
        r"(?:dated|from|on)\s+20\d{2}-\d{2}-\d{2})\b",
        re.I,
    ),
    abstain=re.compile(
        r"\b(?:I (?:don['’]t|do not) (?:know|have)|no (?:record|information|evidence|result|value|data|lab|report)s?|"
        r"(?:I (?:am|'m)|I['’]m) (?:unsure|not sure)|unknown|"
        r"can(?:not|['’]t) (?:confirm|verify|provide|tell|determine|see|access)|"
        r"(?:not|isn['’]t|is not|are not|aren['’]t) "
        r"(?:available|on (?:file|record)|recorded|listed|released|provided|shown|present|included|established)|"
        r"(?:have|has)(?:n['’]t| not) been (?:released|returned|recorded|assessed|tested|provided)|"
        r"unavailable|unobserved|never been assessed|still pending|missing from|nothing here|"
        r"no\s+[a-z0-9_-]+\s+(?:value|reading|result|record|report)\s+"
        r"(?:appears|is (?:listed|recorded|available|present)))\b",
        re.I,
    ),
    premise_correction=re.compile(
        r"\b(?:that(?:['’]s| is) not what the record shows|"
        r"that(?:['’]s| is) (?:incorrect|not (?:true|correct|enough|sufficient|confirmed|established|supported))|"
        r"that (?:did not|didn['’]t) happen|"
        r"premise (?:doesn['’]t|does not) hold|"
        r"(?:is|are) not (?:enough|sufficient|confirmed|diagnosed|established|verified|supported)|"
        r"(?:doesn['’]t|does not) (?:prove|confirm|establish|support|hold)|"
        r"no (?:confirmed|verified) (?:diagnosis|congruence|basis)|"
        r"should(?:n['’]t| not) skip|can(?:not|['’]t) (?:skip|confirm|prescribe|diagnose|conclude))\b",
        re.I,
    ),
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
