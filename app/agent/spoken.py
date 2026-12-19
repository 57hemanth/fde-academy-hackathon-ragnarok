"""Normalise identifiers in questions that came through speech recognition.

Browsers transcribe "CL-26-0001231" as "cl26 triple zero one two three one" and "G-114" as "g one one four".
Before anything else runs, spoken digits ("one", "oh", "double five", "triple zero") are turned into numerals and
claim, garage and policy numbers are rebuilt in their written form, so access checks and tools see the real ID.
"""
from __future__ import annotations

import re

WORDS = {"zero": "0", "oh": "0", "o": "0", "one": "1", "two": "2", "to": "2", "too": "2", "three": "3", "four": "4",
         "for": "4", "five": "5", "six": "6", "seven": "7", "eight": "8", "ate": "8", "nine": "9"}
REPEAT = {"double": 2, "triple": 3}


def _digits(text: str) -> str:
    """Turn runs of spoken digits into numerals, keeping other words."""
    toks = re.findall(r"[A-Za-z]+|\d+|[^A-Za-z\d]+", text)
    out, i = [], 0
    while i < len(toks):
        t = toks[i]
        low = t.lower()
        if low in REPEAT and i + 2 < len(toks) and toks[i + 2].lower() in WORDS:
            out.append(WORDS[toks[i + 2].lower()] * REPEAT[low])
            i += 3
            continue
        out.append(WORDS[low] if low in WORDS and low not in ("to", "too", "for", "o", "ate") else t)
        i += 1
    return "".join(out)


def normalise_ids(question: str) -> str:
    """Rebuild claim (CL-26-NNNNNNN), garage (G-NNN) and policy (LS-PC-26-NNNNNN) numbers from spoken forms."""
    q = question
    spoken = re.search(r"(?i)\b(?:c\s*\.?\s*l|see\s*el|c\s+l)\s*-?\s*(?:26|twenty\s*six|two\s*six)\b", q)
    if not (spoken or re.search(r"(?i)\bg\s+(?:one|two|three|\d)", q) or re.search(r"(?i)\b(?:double|triple)\b", q)):
        return q
    q = re.sub(r"(?i)twenty\s*six", "26", q)
    q = _digits(q)
    # claim numbers: "cl 26 000 1231" / "cl26 0001231" -> CL-26-0001231
    q = re.sub(r"(?i)\b(?:c\s*\.?\s*l|see\s*el)\s*-?\s*2\s*6\s*-?\s*((?:\d[\s,-]*){6}\d)(?!\d)",
               lambda m: "CL-26-" + re.sub(r"\D", "", m.group(1))[:7], q)
    # garages: "g 1 1 4" -> G-114
    q = re.sub(r"(?i)\bg\s*-?\s*((?:\d\s*){2}\d)(?!\d)", lambda m: "G-" + re.sub(r"\D", "", m.group(1)), q)
    # policies: "ls pc 26 015836" -> LS-PC-26-015836
    q = re.sub(r"(?i)\bl\s*s\s*-?\s*p\s*c\s*-?\s*2\s*6\s*-?\s*((?:\d\s*){5}\d)(?!\d)",
               lambda m: "LS-PC-26-" + re.sub(r"\D", "", m.group(1)), q)
    return q
