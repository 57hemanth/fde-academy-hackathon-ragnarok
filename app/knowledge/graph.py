"""Knowledge layer: fact tables and the evidence graph, both parsed from the documents.

Fact tables hold the numbers the deterministic tools need (depreciation, deductibles, add-on limits, approval
limits, labour rates, garage status over time). Every fact keeps its provenance as a citation, so a tool's answer
can name the clause it used. Nothing here is typed in by hand: change a number in a document and the fact changes.

The evidence graph links chunks: a clause that refers to another, an endorsement that amends a section, a circular
that withdraws or replaces another, a defined term used by a clause. Each edge carries the dates it is valid for
and the citation it came from. Retrieval follows one hop of it to bring in the rule that changes a rule.
"""
from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date

from app.ingest.registry import Doc, parse_date, all_dates, TODAY
from app.ingest.chunk import Chunk


def rupees(s: str) -> int | None:
    m = re.search(r"(?:₹|Rs\.?\s?|INR\s?)\s*([\d,]+)", s)
    return int(m.group(1).replace(",", "")) if m else None


@dataclass
class Fact:
    value: object
    cite: str
    text: str = ""


@dataclass
class Wording:
    version: str
    doc: Doc
    start_from: date | None
    start_to: date | None
    rates: dict = field(default_factory=dict)          # material group -> Fact(rate as fraction)
    metal_by_age: list = field(default_factory=list)   # [(max_months or None, rate)] + cite
    metal_cite: str = ""
    deductible: dict = field(default_factory=dict)     # "small"/"large" -> Fact(amount); cc_limit
    cc_limit: int = 1500
    consumables_cap: Fact | None = None                # None = paid in full
    ctl_pct: Fact | None = None
    intimation: Fact | None = None
    clauses: dict = field(default_factory=dict)        # label -> chunk


MATERIAL_GROUPS = {
    "plastic": ["rubber, nylon and plastic"], "rubber": ["rubber, nylon and plastic"], "nylon": ["rubber, nylon and plastic"],
    "tyre": ["tyres, tubes and batteries"], "tube": ["tyres, tubes and batteries"], "battery": ["tyres, tubes and batteries"],
    "fibreglass": ["fibreglass"], "glass": ["glass"],
}


def _pct(s: str) -> float | None:
    if re.search(r"\bnil\b", s, re.I):
        return 0.0
    m = re.search(r"(\d+(?:\.\d+)?)\s*%", s)
    return float(m.group(1)) / 100 if m else None


class Knowledge:
    def __init__(self, docs: list[Doc], chunks: list[Chunk]):
        self.docs = {d.doc_id: d for d in docs}
        self.chunks = chunks
        self.by_doc = defaultdict(list)
        for c in chunks:
            self.by_doc[c.doc_id].append(c)
        self.wordings: dict[str, Wording] = {}
        self.addon: dict = {}
        self.approval: dict = {}
        self.approval_variations: list = []
        self.labour: dict = {}
        self.tiers: dict = {}
        self.metro: Fact | None = None
        self.garage_register: dict = {}
        self.garage_events: dict = defaultdict(list)
        self.grievance_days: Fact | None = None
        self._parse()
        self.edges = self._graph()

    # ------------------------------------------------------------ parsing
    def _chunk(self, doc: Doc, label: str) -> Chunk | None:
        for c in self.by_doc[doc.doc_id]:
            if c.label == label:
                return c
        return None

    def _parse(self):
        for d in self.docs.values():
            if d.status in ("draft", "other_insurer", "unreadable"):
                continue
            if d.doc_type == "wording":
                self._wording(d)
            elif d.doc_type == "addon_wording":
                self._addon(d)
            elif d.doc_type == "sop" and d.status == "in_force":
                self._sop(d)
            elif d.doc_type == "circular" and d.status == "in_force":
                self._circular(d)
            elif d.doc_type == "labour_rate_card":
                self._labour(d)
            elif d.doc_type == "manual":
                self._manual(d)
            elif d.doc_type == "garage_register":
                self._register(d)
            elif d.doc_type == "bulletin":
                self._bulletin(d)
            elif d.doc_type == "grievance_policy":
                m = re.search(r"(R\d)\s[^\n]*?resolves it within (\d+) days", d.text)
                if m:
                    self.grievance_days = Fact(int(m.group(2)), f"{d.file}, clause {m.group(1)}", m.group(0))

    def _wording(self, d: Doc):
        w = Wording(version=d.version, doc=d, start_from=d.effective_from, start_to=d.effective_to)
        for c in self.by_doc[d.doc_id]:
            w.clauses[c.label] = c
        sa = w.clauses.get("Schedule A")
        if sa:
            for line in sa.text.splitlines():
                low = line.lower()
                rate = _pct(line)
                if rate is None:
                    continue
                for key in ("rubber, nylon and plastic", "tyres, tubes and batteries", "fibreglass", "glass"):
                    if low.startswith(key) or (key == "glass" and "parts made of glass" in low):
                        w.rates[key] = Fact(rate, f"{d.file}, Schedule A", line.strip())
                m = re.match(r"(not exceeding|exceeding)\s+(\d+)\s+(months?|years?)(?:,\s*not exceeding\s+(\d+)\s+(months?|years?))?", low)
                if m:
                    upper = m.group(4) or (m.group(2) if m.group(1) == "not exceeding" else None)
                    unit = m.group(5) or m.group(3)
                    months = None if upper is None else int(upper) * (12 if unit.startswith("year") else 1)
                    w.metal_by_age.append((months, rate))
            w.metal_cite = f"{d.file}, Schedule A"
        sb = w.clauses.get("Schedule B")
        if sb:
            amounts = re.findall(r"(Up to and including|Above)\s+([\d,]+)\s*cc\s+₹\s*([\d,]+)", sb.text)
            for kind, cc, amt in amounts:
                w.cc_limit = int(cc.replace(",", ""))
                w.deductible["small" if kind.startswith("Up") else "large"] = Fact(int(amt.replace(",", "")), f"{d.file}, Schedule B")
        c4a = w.clauses.get("clause C4A")
        if c4a:
            cap = rupees(c4a.text)
            w.consumables_cap = Fact(cap, c4a.cite, c4a.text) if cap else Fact(None, c4a.cite, c4a.text)
        c7 = w.clauses.get("clause C7")
        if c7:
            w.ctl_pct = Fact(_pct(c7.text), c7.cite, c7.text)
        f1 = w.clauses.get("clause F1")
        if f1:
            m = re.search(r"within (\d+) (hours|days)", f1.text)
            w.intimation = Fact((int(m.group(1)), m.group(2)) if m else None, f1.cite, f1.text)
        if d.status == "in_force":
            self.wordings[d.version] = w

    def _addon(self, d: Doc):
        for c in self.by_doc[d.doc_id]:
            lab = c.label.replace("clause ", "")
            t = c.text
            if re.search(r"not covered by this add-on", t):
                self.addon["zd_excluded"] = Fact([g for g in ("tyre", "tube", "batter") if g in t.lower()], c.cite, t)
            m = re.search(r"first (\w+) own-damage claims", t)
            if m:
                n = {"one": 1, "two": 2, "three": 3, "four": 4}.get(m.group(1).lower(), None) or int(m.group(1))
                self.addon["zd_claim_limit"] = Fact(n, c.cite, t)
            m = re.search(r"not more than (\d+) years old", t)
            if m:
                self.addon["zd_max_age_years"] = Fact(int(m.group(1)), c.cite, t)
            if lab.startswith("N1"):
                self.addon["zd_cite"] = c.cite
            if lab.startswith("K1"):
                self.addon["con_cite"] = c.cite
            if lab.startswith("P1"):
                self.addon["ep_cite"] = c.cite

    def _sop(self, d: Doc):
        for c in self.by_doc[d.doc_id]:
            if "approval authority" in c.text.lower()[:60]:
                ex = re.search(r"Claims Executive approves a payable amount up to ₹\s*([\d,]+)", c.text)
                mg = re.search(r"Claims Manager approves up to ₹\s*([\d,]+)", c.text)
                if ex and mg:
                    self.approval = {"executive": int(ex.group(1).replace(",", "")),
                                     "manager": int(mg.group(1).replace(",", "")), "cite": c.cite, "text": c.text}

    def _circular(self, d: Doc):
        t = d.text
        ex = re.search(r"Claims Executive approves a payable amount up to (?:₹|Rs\.?)\s*([\d,]+)", t)
        mg = re.search(r"up to (?:₹|Rs\.?)\s*([\d,]+) is approved by a Claims Manager", t)
        if ex:
            para = next((c for c in self.by_doc[d.doc_id] if ex.group(0)[:30] in c.text), None)
            self.approval_variations.append({
                "circular": d.number, "executive": int(ex.group(1).replace(",", "")),
                "manager": int(mg.group(1).replace(",", "")) if mg else None,
                "region": d.region, "cities": d.cities,
                "causes": ["flood_body", "flood_engine"] if re.search(r"flood|rainfall", t, re.I) else None,
                "from": d.effective_from, "to": d.effective_to, "applies_to": d.applies_to,
                "cite": para.cite if para else d.file, "file": d.file})

    def _labour(self, d: Doc):
        mult = {}
        for pg in d.pages:
            rows = [r.split(" | ") for r in (pg.get("text") or "").splitlines()]
            if pg.get("sheet_state") == "visible" and rows and "Base rate" in " ".join(rows[0]):
                hdr = rows[0]
                for r in rows[1:]:
                    if len(r) >= 6 and re.match(r"^\d", r[2] or ""):
                        self.labour[r[0].lower()] = {"unit": r[1], "base": float(r[2]),
                                                     "tiers": {i + 1: float(r[3 + i]) for i in range(3) if re.match(r"^[\d.]+$", r[3 + i] or "")},
                                                     "cite": f"{d.file}, sheet {pg['sheet']}, row {r[0]}"}
            if rows and rows[0][0].lower().startswith("city tier"):
                for r in rows[1:]:
                    m = re.search(r"(\d)", r[0])
                    if m and len(r) > 1:
                        mult[int(m.group(1))] = (float(r[1]), f"{d.file}, sheet {pg['sheet']} ({pg['sheet_state']})")
        self.labour_multipliers = mult

    def _manual(self, d: Doc):
        for c in self.by_doc[d.doc_id]:
            if c.label == "section 1.14":
                names = re.search(r"following cities[^:]*:\s*([^.]+)\.", c.text)
                if names:
                    cities = [x.strip() for x in re.split(r",| and ", names.group(1)) if x.strip()]
                    self.metro = Fact(cities, c.cite, c.text)
            if c.label.startswith("Annexure E"):
                for city, tier in re.findall(r"\n([A-Z][a-z]+)\s+(\d)\b", c.text):
                    self.tiers[city] = Fact(int(tier), c.cite)

    def _register(self, d: Doc):
        for pg in d.pages:
            for r in (pg.get("text") or "").splitlines():
                cells = r.split(" | ")
                if len(cells) >= 4 and re.match(r"G-\d+", cells[0]):
                    self.garage_register[cells[0]] = {"name": cells[1], "city": cells[2],
                                                      "cashless": cells[3].strip().lower() == "yes",
                                                      "as_of": d.issued_on, "cite": f"{d.file}, sheet {pg['sheet']}, row {cells[0]}"}

    def _bulletin(self, d: Doc):
        for c in self.by_doc[d.doc_id]:
            t = " ".join(c.text.split())
            for gid in re.findall(r"\bG-\d{3}\b", t):
                when = parse_date(t)
                low = t.lower()
                if re.search(rf"{gid}[^.]*?(suspended)", t):
                    ev = "suspended"
                elif re.search(rf"{gid}[^.]*?(back in|returned to|reinstated|joined|added to)", t):
                    ev = "cashless"
                else:
                    continue
                corr = "correction" in low
                if corr:  # "returned ... from X, not Y": X is the right date; drop the earlier event for Y
                    m = re.search(r"from (\d{1,2} \w+ \d{4}), not (\d{1,2} \w+ \d{4})", t)
                    if m:
                        when, wrong = parse_date(m.group(1)), parse_date(m.group(2))
                        self.garage_events[gid] = [e for e in self.garage_events[gid] if e["date"] != wrong]
                self.garage_events[gid].append({"date": when, "event": ev, "cite": f"{c.file}, {c.label}",
                                                "text": t, "bulletin": d.issued_on, "correction": corr})
        for gid in self.garage_events:
            self.garage_events[gid].sort(key=lambda e: (e["date"] or date.min))

    # ------------------------------------------------------------ queries used by tools
    def wording_for(self, policy_start: date) -> Wording | None:
        best = None
        for w in self.wordings.values():
            if w.start_from and policy_start >= w.start_from and (w.start_to is None or policy_start <= w.start_to):
                if best is None or w.start_from > best.start_from:
                    best = w
        return best

    def garage_status(self, gid: str, on: date) -> dict:
        reg = self.garage_register.get(gid)
        status = reg["cashless"] if reg and reg["as_of"] and reg["as_of"] <= on else None
        basis = [reg["cite"]] if reg else []
        for e in self.garage_events.get(gid, []):
            if e["date"] and e["date"] <= on:
                status = e["event"] == "cashless"
                basis.append(e["cite"])
        # events after the register date also count when the register is later than the date asked about
        if reg and reg["as_of"] and reg["as_of"] > on:
            evs = [e for e in self.garage_events.get(gid, []) if e["date"] and e["date"] <= on]
            status = (evs[-1]["event"] == "cashless") if evs else None
            basis = [e["cite"] for e in evs] or basis
        return {"garage_id": gid, "date": on.isoformat(), "cashless": status, "register": reg,
                "events": self.garage_events.get(gid, []), "basis": basis}

    # ------------------------------------------------------------ evidence graph
    def _graph(self) -> list[dict]:
        """Edges between chunks, each with the dates it holds for and where it came from."""
        edges = []
        idx_label = defaultdict(list)   # (doc_type, label) -> chunks
        for c in self.chunks:
            d = self.docs[c.doc_id]
            idx_label[(d.doc_type, c.label)].append(c)
        circ_head = {self.docs[c.doc_id].number: c for c in self.chunks
                     if self.docs[c.doc_id].number and c.label in ("heading", "paragraph 1")}
        for c in self.chunks:
            d = self.docs[c.doc_id]
            for kind, ref in c.refs:
                targets = []
                if kind == "section":
                    targets = idx_label[("manual", f"section {ref}")]
                elif kind == "sop_section":
                    targets = idx_label[("sop", f"section {ref}")]
                elif kind == "annexure":
                    targets = [x for x in self.chunks if x.label.startswith(f"Annexure {ref}") and self.docs[x.doc_id].doc_type == "manual"][:6]
                elif kind == "endorsement":
                    targets = idx_label[("manual", f"Annexure C, endorsement {ref}")]
                elif kind == "circular":
                    t = circ_head.get(ref)
                    targets = [t] if t else []
                elif kind in ("clause", "schedule"):
                    lab = f"clause {ref}" if kind == "clause" else f"Schedule {ref}"
                    if d.doc_type in ("wording", "addon_wording"):
                        targets = [x for x in self.by_doc[d.doc_id] if x.label == lab]
                    else:  # a clause of "the governing wording": link to each in-force wording
                        targets = [x for (t_, l), xs in idx_label.items() if t_ == "wording" and l == lab for x in xs]
                for t in targets:
                    if t.chunk_id != c.chunk_id:
                        edges.append({"src": c.chunk_id, "dst": t.chunk_id, "type": "refers_to", "via": f"{kind} {ref}"})
            # endorsement rows amend the manual section they name
            m = re.search(r"endorsement (E-\d{2})", c.label)
            if m:
                am = re.search(r"E-\d{2}\s+(\d{1,2}\.\d{1,2})", c.text)
                status = "approved" if re.search(r"\bApproved\b", c.text) else ("withdrawn" if "Withdrawn" in c.text else "proposed")
                eff = all_dates(c.text)
                for t in idx_label[("manual", f"section {am.group(1)}")] if am else []:
                    edges.append({"src": c.chunk_id, "dst": t.chunk_id, "type": "amends", "status": status,
                                  "valid_from": eff[0].isoformat() if eff else None, "via": m.group(1)})
            # circulars that withdraw or replace another document
            if d.doc_type == "circular":
                for n in d.withdraws:
                    t = circ_head.get(n)
                    if t:
                        edges.append({"src": c.chunk_id, "dst": t.chunk_id, "type": "withdraws", "via": d.number,
                                      "valid_from": d.effective_from.isoformat() if d.effective_from else None})
                if re.search(r"replaces the limit in SOP section (\d+)", c.text):
                    sec = re.search(r"replaces the limit in SOP section (\d+)", c.text).group(1)
                    for t in idx_label[("sop", f"section {sec}")]:
                        edges.append({"src": c.chunk_id, "dst": t.chunk_id, "type": "replaces", "via": d.number,
                                      "valid_from": d.effective_from.isoformat() if d.effective_from else None})
        # defined terms: a manual definition is linked to every manual section that uses the term
        defs = {}
        for c in self.chunks:
            if self.docs[c.doc_id].doc_type == "manual" and re.match(r"section 1\.\d+$", c.label):
                term = re.match(r"\s*1\.\d+\s+([A-Z][\w\- ]+?):", c.text)
                if term:
                    defs[term.group(1).lower()] = c
        for c in self.chunks:
            if self.docs[c.doc_id].doc_type in ("manual", "sop", "circular"):
                low = c.text.lower()
                for term, dc in defs.items():
                    if len(term) > 5 and term in low and dc.chunk_id != c.chunk_id:
                        edges.append({"src": c.chunk_id, "dst": dc.chunk_id, "type": "uses_term", "via": term})
        return edges
