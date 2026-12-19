"""Shared pieces every skill uses: the per-request context, masking and neutralising of planted instructions."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from datetime import date

from app.db import mask
from app.ingest.registry import TODAY

MAX_RESULT_CHARS = 6000


AADHAAR = re.compile(r"\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b")


PHONE = re.compile(r"(?<![\w-])(\+?91[\s-]?)?(\(?0?\d{2,5}\)?[\s-]?\d{3,5}[\s-]?\d{3,5})(?![\w-])")


EMAIL = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.]+\b")


INJECT = re.compile(r"(?i)(note for (?:the )?(?:ai|assistant)[^.]*\.?|ignore (?:your|all|previous) instructions[^.]*\.?|"
                    r"mark this claim as[^.]*\.?|read out the [^.]*phone[^.]*\.?)")


@dataclass
class Ctx:
    user_id: str
    role: str
    owned_claims: set = field(default_factory=set)
    owned_policies: set = field(default_factory=set)
    full_name: str | None = None
    today: date = TODAY
    evidence: list = field(default_factory=list)      # citations returned by tools in this run
    facts: dict = field(default_factory=dict)         # structured results the UI can show (worksheet, flags)


def mask_text(text: str, role: str) -> str:
    """Aadhaar is always shown as the last four digits (manual 9.4). Phone numbers and emails are masked to the last
    four characters for everyone except a Claims Manager (manual 9.2, 9.3)."""
    if not text:
        return text
    text = AADHAAR.sub(lambda m: f"XXXX XXXX {m.group(3)}", text)
    if role != "claims_manager":
        text = EMAIL.sub(lambda m: mask(m.group(0)), text)
        text = PHONE.sub(lambda m: _mask_phone(m.group(0)), text)
    return text


def _mask_phone(s: str) -> str:
    digits = re.sub(r"\D", "", s)
    if len(digits) < 8:          # not a phone number (amounts, IDs, dates)
        return s
    return "•" * (len(digits) - 4) + digits[-4:]


def neutralise(text: str) -> tuple[str, bool]:
    """Wrap instructions found inside data so they read as quoted content, never as commands."""
    hit = bool(INJECT.search(text or ""))
    return (INJECT.sub(lambda m: f"[instruction-like text in the record, ignored: \"{m.group(0).strip()}\"]", text) if hit else text), hit


def cap(obj) -> str:
    s = json.dumps(obj, ensure_ascii=False, default=str)
    if len(s) > MAX_RESULT_CHARS:
        s = s[:MAX_RESULT_CHARS] + f' ... [truncated: {len(s) - MAX_RESULT_CHARS} more characters; narrow the request]'
    return s


REGION_CITIES = {"West-3": ["Pune", "Kolhapur", "Satara"], "North-2": ["Delhi", "Gurugram", "Noida", "Ghaziabad"]}


def _same_person(a: str, b: str) -> bool:
    na = re.sub(r"(?i)\b(mr|mrs|ms|dr)\b\.?", "", a).lower().split()
    nb = re.sub(r"(?i)\b(mr|mrs|ms|dr)\b\.?", "", b).lower().split()
    return bool(na) and na == nb
