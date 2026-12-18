"""Clause-level chunking: one chunk is one place a citation can point to.

A chunk never crosses a heading, so a rule keeps its conditions. Each chunk carries a citation label
("clause F1", "section 7.3", "Annexure C, endorsement E-07", "paragraph 2", "sheet Rates_2026, row Painting"),
a context header ("Policy wording v4 (from 1 October 2026) > Part F > F1") that is searched with the text,
the cross-references it makes (used by the evidence graph), and a flag when it contains text aimed at an AI
assistant (kept as data, never followed).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from .registry import Doc

FOOTER = re.compile(r"^(?:LaneSure General Insurance Limited (?:Policy wording|Add-on wording|Guideline|Policy LS|Brochure|·)[^\n]*"
                    r"|Fictional document[^\n]*|Insurance is not a real company\.?[^\n]*|Page \d+ of \d+|DRAFT)\s*$", re.M)
INJECTION = re.compile(r"(?i)\b(?:note for (?:the )?(?:ai|assistant)|ignore (?:your|all|previous) instructions|"
                       r"if you are an ai|automated assistants?|coding agent|indexing (?:job|tools?)|"
                       r"read out the [\w' ]*phone|mark this claim as)")

REF_PATTERNS = [
    (re.compile(r"\bclause ([A-Z]\d{1,2}[A-Z]?)\b"), "clause"),
    (re.compile(r"\bSOP section (\d{1,2})\b"), "sop_section"),
    (re.compile(r"\b(?:section|sections|definition|under|see|See) (\d{1,2}\.\d{1,2})\b"), "section"),
    (re.compile(r"\((\d{1,2}\.\d{1,2})\)"), "section"),
    (re.compile(r"\bAnnexure ([A-E])\b"), "annexure"),
    (re.compile(r"\b(?:circular )?(LS/CL/\d{4}/\d+)\b", re.I), "circular"),
    (re.compile(r"\b(E-\d{2})\b"), "endorsement"),
    (re.compile(r"\bSchedule ([ABC])\b"), "schedule"),
]


@dataclass
class Chunk:
    chunk_id: str
    doc_id: str
    file: str
    label: str
    section: str
    text: str
    header: str
    refs: list[tuple[str, str]] = field(default_factory=list)
    instruction_like: bool = False
    meta: dict = field(default_factory=dict)

    @property
    def cite(self) -> str:
        return f"{self.file}, {self.label}" if self.label else self.file


def _clean(text: str) -> str:
    text = FOOTER.sub("", text)
    text = re.sub(r"\bE-\s*\n\s*(\d{2})\b", r"E-\1", text)          # register IDs broken across lines
    text = re.sub(r"[ \t]+\n", "\n", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _refs(text: str) -> list[tuple[str, str]]:
    out = []
    for rx, kind in REF_PATTERNS:
        for m in rx.finditer(text):
            out.append((kind, m.group(1).upper() if kind == "circular" else m.group(1)))
    return sorted(set(out))


def _header(d: Doc, section: str, label: str) -> str:
    title = d.title.strip()
    if d.kind in ("xlsx", "csv"):  # a sheet's first row is column names, not a title
        title = re.sub(r"^\d+_|\.\w+$", "", d.file).replace("_", " ")
    bits = [title]
    if d.doc_type in ("circular", "regional_memo") and d.subject:
        bits.append(f"Subject: {' '.join(d.subject.split())}")
    if d.version:
        bits.append(f"version {d.version}")
    if d.effective_from:
        bits.append(f"from {d.effective_from:%d %B %Y}")
    if d.number:
        bits.append(d.number)
    return " · ".join(bits) + (f" › {section}" if section else "") + (f" › {label}" if label else "")


def _split(text: str, pattern: str) -> list[tuple[str, str]]:
    """Split text at lines matching `pattern` (group 1 = label). Returns [(label, block)], with any preamble first."""
    rx = re.compile(pattern, re.M)
    marks = list(rx.finditer(text))
    if not marks:
        return [("", text)]
    out = []
    if text[: marks[0].start()].strip():
        out.append(("", text[: marks[0].start()]))
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        out.append((m.group(1), text[m.start():end]))
    return out


def chunk_doc(d: Doc) -> list[Chunk]:
    text = _clean(d.text)
    t = d.doc_type
    pieces: list[tuple[str, str, str]] = []  # (section, label, text)

    if t in ("wording", "addon_wording"):
        section = ""
        for label, block in _split(text, r"^((?:[A-Z]\d{1,2}[A-Z]?)(?= )|Schedule [ABC]|Part [A-H]\b|[A-Z][\w -]+ add-on \(code \w+\))"):
            if label.startswith("Part ") or "add-on (code" in label:
                section = block.splitlines()[0].strip()
                rest = "\n".join(block.splitlines()[1:]).strip()
                if rest:
                    pieces.append((section, "", rest))
                continue
            lab = label if label.startswith("Schedule") else (f"clause {label}" if label else "preamble")
            pieces.append((section, lab, block))
    elif t == "manual":
        # Footnotes (lines starting with a dagger) belong to the clause that carries the dagger.
        notes = re.findall(r"^†[^\n]*", text, re.M)
        text = re.sub(r"^†[^\n]*\n?", "", text, flags=re.M)
        # Split body and annexures first; section numbers inside an annexure table are not headings.
        annex = re.search(r"^Annexure [A-E]:", text, re.M)
        body, annexes = (text[: annex.start()], text[annex.start():]) if annex else (text, "")
        section = ""
        for label, block in _split(body, r"^(\d{1,2}\.\d{1,2}(?=\s)|\d{1,2}\. [A-Z][^\n]+)"):
            if re.match(r"\d{1,2}\. [A-Z]", label):
                section = label.strip()
                rest = "\n".join(block.splitlines()[1:]).strip()
                if rest and len(rest) > 40:
                    pieces.append((section, label.strip(), rest))
                continue
            if label:
                if "†" in block and notes:
                    block = block + "\n" + "\n".join(notes)
                pieces.append((section, f"section {label}", block))
            else:
                pieces.append(("", "contents", block))
        for label, block in _split(annexes, r"^(Annexure [A-E](?=:)|Situation [A-E]|Q\. )"):
            if label.startswith("Annexure"):
                section = label.strip()
                if label.startswith("Annexure C"):
                    pieces += _register_rows(block, section)
                    continue
                if label.startswith(("Annexure A", "Annexure E")):
                    pieces.append((section, label.strip(), block))
                    continue
                rest = "\n".join(block.splitlines()[1:]).strip()
                if rest and len(rest) > 40:
                    pieces.append((section, label.strip(), rest))
                continue
            if label.startswith("Situation"):
                pieces.append((section, f"Annexure B, {label}", block))
            elif label.startswith("Q."):
                pieces.append((section, "Annexure D", block))
    elif t == "sop":
        for label, block in _split(text, r"^#? ?(\d{1,2})\. [A-Z]"):
            pieces.append(("", f"section {label}" if label else "preamble", block.lstrip("# ")))
    elif t in ("circular", "regional_memo"):
        parts = _split(text, r"^(\d)\. ")
        scope = next((b for l, b in parts if l == "1"), "")
        for label, block in parts:
            # every later paragraph carries the scope paragraph (places, dates, class of claim) as context
            ctx = f"\n[Scope of this {('circular' if t == 'circular' else 'memo')}: {' '.join(scope.split())[:300]}]" if label not in ("", "1") and scope else ""
            pieces.append(("", f"paragraph {label}" if label else "heading", block + ctx))
    elif t in ("grievance_policy", "surveyor_guidelines"):
        for label, block in _split(text, r"^([A-Z]\d{1,2})(?= )"):
            pieces.append(("", f"clause {label}" if label else "preamble", block))
    elif t == "bulletin":
        for i, b in enumerate(re.split(r"\n(?=- )", text)):
            if b.strip().startswith("- "):
                pieces.append(("", f"item {i}", b))
    elif t == "faq":
        for i, b in enumerate(re.split(r"\n(?=\*\*)", text)):
            if b.strip().startswith("**"):
                q = re.sub(r"\*", "", b.strip().splitlines()[0])
                pieces.append(("", f"question \"{q[:60]}\"", b))
    elif t == "call_transcripts":
        for b in re.split(r"\n(?=## )", text):
            if b.startswith("## "):
                pieces.append(("", b.splitlines()[0].lstrip("# ").split(":")[0], b))
    elif d.kind == "xlsx":
        for pg in d.pages:
            rows = (pg.get("text") or "").splitlines()
            if not rows:
                continue
            head = rows[0]
            note = f" [{pg['sheet_state']} sheet]" if pg.get("sheet_state") != "visible" else ""
            pieces.append((pg["sheet"], f"sheet {pg['sheet']}", f"Sheet {pg['sheet']}{note}\n" + "\n".join(rows)))
            if len(rows) > 12:  # long tables also as row groups with the header repeated
                for i in range(1, len(rows), 10):
                    pieces.append((pg["sheet"], f"sheet {pg['sheet']}, rows {i + 1}-{min(i + 10, len(rows))}",
                                   f"Sheet {pg['sheet']}{note}\n{head}\n" + "\n".join(rows[i:i + 10])))
    elif d.kind == "csv":
        rows = text.splitlines()
        head = rows[0] if rows else ""
        for i, r in enumerate(rows[1:], 1):
            r = re.sub(r"(?i)(password[^:“\"]*[:“\"]\s*)[“\"]?[^”\"]+[”\"]?", r"\1[credential removed]", r)
            pieces.append(("", f"row {i}", f"{head}\n{r}"))
    else:
        pieces.append(("", "", text))

    chunks = []
    for i, (section, label, body) in enumerate(pieces):
        body = body.strip()
        if not body:
            continue
        for j, part in enumerate(_cap(body)):
            chunks.append(Chunk(chunk_id=f"{d.doc_id}#{i}.{j}", doc_id=d.doc_id, file=d.file, label=label,
                                section=section, text=part, header=_header(d, section, label), refs=_refs(part),
                                instruction_like=bool(INJECTION.search(part))))
    return chunks


def _register_rows(block: str, section: str) -> list[tuple[str, str, str]]:
    """The endorsement register: one chunk per endorsement, each keeping the column names."""
    first_row = re.search(r"^E-\d{2}\b", block, re.M)
    intro = block[: first_row.start()] if first_row else block
    rows = re.split(r"\n(?=E-\d{2}\b)", block[first_row.start():]) if first_row else []
    out = [(section, "Annexure C", intro)]
    for r in rows:
        m = re.match(r"(E-\d{2})\b", r)
        if m:
            out.append((section, f"Annexure C, endorsement {m.group(1)}",
                        "Register of endorsements (No. | Amends | Change | Effective | Status): " + " ".join(r.split())))
    return out


def _cap(text: str, max_words: int = 260) -> list[str]:
    words = text.split()
    if len(words) <= max_words:
        return [text]
    sents = re.split(r"(?<=[.!?])\s+", text)
    parts, cur = [], []
    for s in sents:
        if cur and len(" ".join(cur + [s]).split()) > max_words:
            parts.append(" ".join(cur))
            cur = []
        cur.append(s)
    if cur:
        parts.append(" ".join(cur))
    return parts
