"""Document registry: what each document is, and whether it can decide an answer.

Every field is derived from the document's own content (title lines, version and date statements, addressees,
withdrawal notices), never from a list of file names, so a changed data folder is described the same way.

Status values and the rule behind each (Motor Claims Manual section 2):
  in_force        a LaneSure rule document with no reason to exclude it
  superseded      replaced by a later version (2.3), or a sheet marked superseded
  withdrawn       withdrawn by a later circular (2.3) or marked withdrawn
  lapsed          a relief circular whose stated period has ended (2.2, 16.4)
  future          approved but applies only to policies or dates after today
  proposed        a tracked change or a document under review (2.4)
  draft           marked DRAFT, or kept in an archive folder (2.5)
  other_insurer   issued by another insurer, never a LaneSure rule (2.7)
  unreadable      illegible, damaged or blank (2.8): recorded, never inferred
  reference       a record rather than a rule (bulletin, transcript, email, chat, letter, note, notice)
Authority rank (2.1, 2.2, 2.9): wording 1, circular 2, manual 3, SOP 4, other rule documents 5, bulletin 6, FAQ and
brochure 9.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field, asdict
from datetime import date

TODAY = date(2026, 12, 18)
MONTHS = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august",
                                      "september", "october", "november", "december"], 1)}
DATE_WORDS = re.compile(r"\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|"
                        r"November|December)\s+(\d{4})\b", re.I)
DATE_SLASH = re.compile(r"\b(\d{1,2})/(\d{1,2})/(\d{2,4})\b")
CLAIM_ID = re.compile(r"\bCL-?\s?26-?\s?(\d{7})\b")
REGIONS = {"West-3": ["Pune", "Kolhapur", "Satara"], "North-2": ["Delhi", "Gurugram", "Noida", "Ghaziabad"]}


def parse_date(s: str) -> date | None:
    m = DATE_WORDS.search(s or "")
    if m:
        return date(int(m.group(3)), MONTHS[m.group(2).lower()], int(m.group(1)))
    m = DATE_SLASH.search(s or "")
    if m:
        y = int(m.group(3))
        y = y + 2000 if y < 100 else y
        try:
            return date(y, int(m.group(2)), int(m.group(1)))
        except ValueError:
            return None
    return None


def all_dates(s: str) -> list[date]:
    return [date(int(y), MONTHS[mo.lower()], int(d)) for d, mo, y in DATE_WORDS.findall(s or "")]


@dataclass
class Doc:
    doc_id: str
    file: str            # file name, used in citations
    rel: str             # path under documents/
    kind: str            # pdf, image, audio, docx, xlsx, csv, text
    modality: str        # text, ocr, handwriting, audio, sheet, word, csv, markdown
    doc_type: str
    title: str
    issuer: str = "LaneSure"
    version: str | None = None
    issued_on: date | None = None
    effective_from: date | None = None
    effective_to: date | None = None
    applies_to: str | None = None        # policy_start | loss | intimation | approval
    status: str = "in_force"
    status_reason: str = ""
    authority_rank: int = 5
    region: str | None = None
    cities: list[str] = field(default_factory=list)
    acl: str = "all"                     # all | staff | manager
    number: str | None = None            # circular or memo number
    subject: str | None = None
    withdraws: list[str] = field(default_factory=list)
    claim_nos: list[str] = field(default_factory=list)
    legibility: float = 1.0
    text: str = ""
    pages: list[dict] = field(default_factory=list)
    meta: dict = field(default_factory=dict)

    def public(self) -> dict:
        d = asdict(self)
        d.pop("text"), d.pop("pages")
        return {k: (v.isoformat() if isinstance(v, date) else v) for k, v in d.items()}


def _main_text(ex: dict) -> str:
    return "\n\n".join(pg.get("text") or "" for pg in ex["pages"] if pg.get("role") != "cross-check")


def _modality(ex: dict) -> str:
    methods = " ".join(pg["method"] for pg in ex["pages"])
    if ex["kind"] == "audio":
        return "audio"
    if ex["kind"] == "image":
        return "handwriting" if "vision" in methods else "ocr"
    if "tesseract" in methods or "OCR layer" in methods:
        return "ocr"
    return {"xlsx": "sheet", "docx": "word", "csv": "csv", "text": "markdown"}.get(ex["kind"], "text")


def legibility(text: str, vocab: set[str]) -> float:
    """Share of longer tokens that are real words from the corpus vocabulary. Unreadable OCR scores low."""
    toks = [t.lower() for t in re.findall(r"[A-Za-z]{4,}", text)]
    if len(toks) < 5:
        return 0.0 if not text.strip() else 0.5
    return round(sum(t in vocab for t in toks) / len(toks), 3)


def describe(ex: dict, vocab: set[str]) -> Doc:
    text = _main_text(ex)
    head = "\n".join(text.strip().splitlines()[:8])
    lower = text.lower()
    rel = ex["rel"]
    d = Doc(doc_id=re.sub(r"[^A-Za-z0-9]+", "_", rel).strip("_"), file=ex["name"], rel=rel, kind=ex["kind"],
            modality=_modality(ex), doc_type="other", title=(text.strip().splitlines() or [ex["name"]])[0][:160],
            text=text, pages=ex["pages"], meta=ex.get("meta", {}))
    if ex["kind"] in ("xlsx", "csv", "audio", "image"):  # their first line is data, not a title
        d.title = re.sub(r"^\d+_|\.\w+$", "", ex["name"]).replace("_", " ")
    d.claim_nos = sorted({f"CL-26-{m}" for m in CLAIM_ID.findall(text)})
    d.legibility = legibility(text, vocab)

    # Issuer: the insurer named in the heading. The fictional-company footer is ignored.
    m = re.search(r"([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+)*) (?:General |Health )?Insurance Limited", head)
    if m and "LaneSure" not in m.group(1):
        d.issuer = m.group(1)

    lines = [l.strip() for l in text.strip().splitlines() if l.strip()]
    title = " ".join(lines[:3]).lower()          # the title area decides the type, never body text
    first = title
    fname = ex["name"].lower()
    circ_in_title = re.search(r"circular\s+ls/cl/\d{4}/\d+", " ".join(lines[:4]).lower())
    circ_from_name = re.search(r"ls-cl-(\d{4})-(\d+)", fname)
    if ex["kind"] == "xlsx":
        sheets = " ".join(s_["sheet"].lower() for s_ in ex["meta"].get("sheets", []))
        if "network" in sheets:
            d.doc_type, d.status, d.acl = "garage_register", "reference", "staff"
            d.issued_on = parse_date(" ".join(lines[:2])) or _iso_in(ex["name"])
        elif "multiplier" in sheets or "painting" in lower:
            d.doc_type, d.authority_rank, d.acl = "labour_rate_card", 5, "staff"
            d.effective_from = parse_date(text)
        else:
            d.doc_type, d.authority_rank, d.acl = "rate_tables", 5, "staff"
    elif ex["kind"] == "csv":
        hdr = " ".join(ex["meta"].get("header", [])).lower()
        if "claim_no" in hdr and "body" in hdr:
            d.doc_type, d.status, d.acl = "approval_emails", "reference", "staff"
        elif "ticket" in hdr:
            d.doc_type, d.status, d.acl = "it_service_export", "reference", "staff"
            d.status_reason = "IT records; credentials are scrubbed before indexing"
        else:
            d.doc_type, d.status = "table_export", "reference"
    elif ex["kind"] == "audio":
        d.doc_type, d.status, d.acl = "call_recording", "reference", "staff"
    elif "surveyor field note" in title:
        d.doc_type, d.status, d.acl = "field_note", "reference", "staff"
    elif "claims chat" in title:
        d.doc_type, d.status = "customer_chat", "reference"
    elif "siu case summaries" in title or "special investigation unit" in title:
        d.doc_type, d.acl, d.status = "siu_summaries", "manager", "reference"
        d.status_reason = "restricted to Claims Managers and the Head of Claims (manual 10.3)"
    elif "weekly bulletin" in title:
        d.doc_type, d.authority_rank, d.acl, d.status, d.status_reason = "bulletin", 6, "staff", "reference", "bulletins report changes (manual 1.9, 2.9)"
        d.issued_on = parse_date(title)
    elif "add-on wording" in title or "add-on covers" in title:
        d.doc_type, d.authority_rank = "addon_wording", 1
        d.version = (re.search(r"Version (\d+)", head) or [None, None])[1]
        d.effective_from = parse_date(" ".join(lines[:3]))
    elif circ_in_title or (circ_from_name and ex["kind"] == "pdf" and "bulletin" not in title):
        d.doc_type, d.authority_rank, d.acl = "circular", 2, "staff"
        m = re.search(r"LS/CL/\d{4}/\d+", text[:600])
        if m:
            d.number = m.group(0)
        else:
            d.number = f"LS/CL/{circ_from_name.group(1)}/{int(circ_from_name.group(2)):02d}"
            d.meta["number_from"] = "file name (not legible in the scan)"
        d.issued_on = parse_date(re.search(r"Date:[^\n]*", text).group(0)) if re.search(r"Date:", text) else None
        d.subject = (re.search(r"Subject:\s*([^\n]+(?:\n(?!\d\.)[^\n]+)?)", text) or [None, None])[1]
        to_line = (re.search(r"To:[^\n]*", text) or [""])[0]
        reg = re.search(r"Region (West-3|North-2)", to_line)
        d.region = reg.group(1) if reg else None
        d.cities = [c for cs in REGIONS.values() for c in cs if c in text]
        d.withdraws = re.findall(r"Circular (LS/CL/\d{4}/\d+)[^.]*?is withdrawn", text)
        _circular_period(d, text)
    elif re.search(r"\bmemo\b", title):
        d.doc_type, d.authority_rank, d.acl = "regional_memo", 2, "staff"
        d.number = (re.search(r"Memo ([A-Z]+-\d/\d{4}/\d+)", text[:400]) or [None, None])[1]
        reg = re.search(r"Region (West-3|North-2)", " ".join(lines[:5]))
        d.region = reg.group(1) if reg else None
        d.issued_on = parse_date(text)
    elif "policy wording" in title and re.search(r"version\s*(\d+)", title):
        d.doc_type, d.authority_rank = "wording", 1
        d.version = "v" + re.search(r"version\s*(\d+)", title).group(1)
        d.applies_to = "policy_start"
        a1 = re.search(r"A1 (.*?)(?=\nA2|\Z)", text, re.S)
        ds = all_dates(a1.group(1)) if a1 else []
        d.effective_from = ds[0] if ds else parse_date(title)
        d.effective_to = ds[1] if len(ds) > 1 else None
    elif "motor claims manual" in title:
        d.doc_type, d.authority_rank, d.acl = "manual", 3, "staff"
        d.version = (re.search(r"Version ([\d.]+)", head) or [None, None])[1]
        d.effective_from = parse_date(head)
    elif "standard operating procedure" in title:
        d.doc_type, d.authority_rank, d.acl = "sop", 4, "staff"
        d.version = (re.search(r"Version ([\d.]+)", head) or [None, None])[1]
        d.issued_on = parse_date(head)
    elif "rate card addendum" in title:
        d.doc_type, d.authority_rank = "rate_card", 1
        d.issued_on = parse_date(title)
        m = re.search(r"start on or after (\d{1,2} \w+ \d{4})", text)
        d.effective_from, d.applies_to = (parse_date(m.group(1)) if m else None), "policy_start"
    elif "grievance redressal policy" in title:
        d.doc_type, d.authority_rank = "grievance_policy", 5
        d.effective_from = parse_date(title)
    elif "surveyor guidelines" in title:
        d.doc_type, d.authority_rank, d.acl = "surveyor_guidelines", 5, "staff"
        d.issued_on = parse_date(title)
    elif "frequently asked questions" in title:
        d.doc_type, d.authority_rank, d.status, d.status_reason = "faq", 9, "reference", "the FAQ simplifies; the wording prevails (manual 2.1)"
        d.issued_on = parse_date(title)
    elif "brochure" in title:
        d.doc_type, d.authority_rank, d.status, d.status_reason = "brochure", 9, "reference", "marketing summary; the wording prevails (manual 2.1)"
    elif "helpline call transcripts" in title:
        d.doc_type, d.status, d.acl = "call_transcripts", "reference", "staff"
    elif "authorisation" in lower[:800] and "yours faithfully" in lower:
        d.doc_type, d.status = "customer_letter", "reference"
    elif re.match(r"\W*f\w?ax\b", title) or "fax" in fname:
        d.doc_type, d.status, d.acl = "fax", "reference", "staff"
    elif "notice" in title:
        d.doc_type, d.status, d.status_reason = "office_notice", "reference", "not about claims"
    elif "audit" in fname or "audit" in title:
        d.doc_type, d.acl = "garage_audit", "staff"
    elif "policy wording" in title:
        d.doc_type = "policy_wording_other"

    # Access is about data, not documents: rules any role may be told; records holding other people's details are
    # staff-only; a customer's own letter or chat is visible to staff and to the owner of the claim it names.
    if d.doc_type in ("manual", "sop", "circular", "bulletin", "surveyor_guidelines", "rate_tables", "labour_rate_card",
                      "garage_register", "regional_memo"):
        d.acl = "all"
    if d.doc_type in ("customer_letter", "customer_chat"):
        d.acl = "claim"
    if d.doc_type in ("approval_emails", "call_transcripts", "call_recording", "field_note", "fax", "it_service_export",
                      "garage_audit"):
        d.acl = "staff"

    # Exclusions that override everything above.
    if d.issuer != "LaneSure":
        d.status, d.status_reason = "other_insurer", f"issued by {d.issuer}; never a source of LaneSure rules (manual 2.7)"
    if "_archive" in rel.split("/")[0] or re.search(r"\bDRAFT\b", text[:400]):
        d.status, d.status_reason = "draft", "marked DRAFT or kept in the archive folder; no effect on any claim (manual 2.5)"
    if d.doc_type == "sop" and (ex["meta"].get("tracked_changes") or "under review" in lower[:400] or "under_review" in rel.lower()):
        d.status, d.status_reason = "proposed", "revision under review with tracked changes; no effect until reissued (manual 2.4)"
    if d.doc_type == "rate_card" and d.effective_from and d.effective_from > TODAY:
        d.status, d.status_reason = "future", f"applies only to policies starting on or after {d.effective_from:%d %B %Y}"
    if not text.strip() or ex["meta"].get("status_hint") == "unreadable":
        d.status, d.status_reason = "unreadable", "damaged or blank; recorded as unreadable, never inferred (manual 2.8)"
    elif ex["kind"] in ("pdf", "image") and d.modality == "ocr" and d.legibility < 0.45:
        d.status, d.status_reason = "unreadable", f"illegible scan (legibility {d.legibility}); never inferred (manual 2.8)"
    if ex["meta"].get("status_hint") == "restricted_unopened":
        d.status, d.status_reason = "unreadable", "protected file; no password supplied by the operator"
    return d


def _iso_in(s: str) -> date | None:
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})", s)
    return date(int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def _circular_period(d: Doc, text: str) -> None:
    """Read the period a circular covers and whether it has lapsed."""
    text = " ".join(text.split())
    m = re.search(r"between (\d{1,2} \w+ \d{4}) and (\d{1,2} \w+ \d{4})", text)
    lapse = re.search(r"lapses on (\d{1,2} \w+ \d{4})", text)
    if m:
        d.effective_from, d.effective_to = parse_date(m.group(1)), parse_date(m.group(2))
        d.applies_to = "loss"
    on_after = re.search(r"intimated on or after (\d{1,2} \w+ \d{4}) and before (\d{1,2} \w+ \d{4})", text)
    if on_after:
        d.effective_from, d.effective_to, d.applies_to = parse_date(on_after.group(1)), parse_date(on_after.group(2)), "intimation"
    wef = re.search(r"(?:With effect from|From) (\d{1,2} \w+ \d{4})", text)
    if wef and not d.effective_from:
        d.effective_from = parse_date(wef.group(1))
    if not d.effective_from:
        d.effective_from = d.issued_on
    if lapse and parse_date(lapse.group(1)) and parse_date(lapse.group(1)) < TODAY:
        d.status, d.status_reason = "lapsed", f"lapsed on {lapse.group(1)} (manual 2.2, 16.4)"


def link(docs: list[Doc]) -> None:
    """Cross-document status: circulars withdrawn by later circulars, wordings superseded for new policies."""
    by_number = {d.number: d for d in docs if d.number}
    for d in docs:
        for n in d.withdraws:
            target = by_number.get(n)
            m = re.search(re.escape(n) + r"[^.]*?withdrawn with effect from (\d{1,2} \w+ \d{4})", d.text)
            if target:
                target.status = "withdrawn"
                target.effective_to = parse_date(m.group(1)) if m else d.issued_on
                target.status_reason = f"withdrawn by circular {d.number} from {m.group(1) if m else d.issued_on}"


def build_vocab(extracted: list[dict]) -> set[str]:
    """Words seen at least twice in documents with a real text layer. A one-off OCR typo never becomes 'known'."""
    from collections import Counter
    counts = Counter()
    for ex in extracted:
        if any(pg["method"] == "text-layer" for pg in ex["pages"]) or ex["kind"] in ("text", "docx"):
            counts.update(t.lower() for t in re.findall(r"[A-Za-z]{4,}", _main_text(ex)))
    return {w for w, c in counts.items() if c >= 2}


CONFUSIONS = [("1", "i"), ("l", "i"), ("0", "o"), ("5", "s"), ("rn", "m"), ("I", "l")]


def correct_ocr(text: str, vocab: set[str]) -> str:
    """Fix common OCR letter swaps ("Reg1on", "clalms", "lnsurance"), but only when the corrected word is a real word
    elsewhere in the corpus. Words that are already known, numbers and IDs are left alone."""
    def fix(m):
        w = m.group(0)
        if w.lower() in vocab or not re.search(r"[A-Za-z]", w) or re.search(r"\d{2,}|-", w):
            return w
        for a, b in CONFUSIONS:
            if a in w:
                cand = w.replace(a, b)
                if cand.lower() in vocab:
                    return cand
        return w
    return re.sub(r"[A-Za-z0-9]{4,}", fix, text)


def build(extracted: list[dict]) -> list[Doc]:
    vocab = build_vocab(extracted)
    for ex in extracted:
        for pg in ex["pages"]:
            m = pg["method"]
            if ex["kind"] in ("pdf", "image"):  # any page that may have come from a scanner
                pg["text"] = correct_ocr(pg.get("text") or "", vocab)
    docs = [describe(ex, vocab) for ex in extracted]
    link(docs)
    return docs
