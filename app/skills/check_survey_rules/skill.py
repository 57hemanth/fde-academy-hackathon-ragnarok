"""Skill: check_survey_rules. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, claim_no: str) -> dict:
    """Does the claim need a physical survey, and must it be referred to a Claims Manager before assessment?
    Photo-assessment limit: SOP section 4 as varied by circulars in force (manual 4.2); night-time loss from the
    customer's own messages (1.16, 4.7); high use from the surveyor's odometer reading (4.6, 4.8)."""
    claim_no = t._norm_claim(claim_no)
    ok, why = t._claim_access(ctx, claim_no)
    if not ok:
        return {"access": "denied", "reason": why, "refuse": True}
    db = t._db(ctx)
    c = dict(db.execute("SELECT * FROM claims WHERE claim_no=?", (claim_no,)).fetchone())
    sids = [r[0] for r in db.execute("SELECT survey_id FROM surveys WHERE claim_no=?", (claim_no,))]
    files = [d for d in t.c.docs if claim_no in d.claim_nos or any(sid in d.file or sid in d.text for sid in sids)]
    reasons_phys, reasons_ref, sources = [], [], []
    man = {ch.label: ch for ch in t.c.chunks if t.c.doc_by_id[ch.doc_id].doc_type == "manual"}
    sop = {ch.label: ch for ch in t.c.chunks if t.c.doc_by_id[ch.doc_id].doc_type == "sop"
           and t.c.doc_by_id[ch.doc_id].status == "in_force"}
    # photo-assessment limit
    limit, limit_src = None, None
    s4 = sop.get("section 4")
    if s4:
        m = re.search(r"exceeds ₹\s*([\d,]+)", s4.text)
        limit, limit_src = (int(m.group(1).replace(",", "")), s4.cite) if m else (None, None)
    for d in t.c.docs:
        if d.doc_type == "circular" and d.status == "in_force":
            text = " ".join(d.text.split())
            m = re.search(r"collision claim may be assessed on photographs when the garage estimate is up to ₹\s*([\d,]+)", text)
            if m and c["cause"] == "collision" and d.effective_from and d.effective_from <= ctx.today:
                para = next((ch for ch in t.c.chunks if ch.doc_id == d.doc_id and "photographs" in ch.text), None)
                limit, limit_src = int(m.group(1).replace(",", "")), (para.cite if para else d.file)
    est = c["estimate_amount"]
    if limit and est and est > limit:
        reasons_phys.append(f"estimate ₹{est:,} is above the photo-assessment limit of ₹{limit:,} ({limit_src})")
    if limit_src:
        sources.append(limit_src)
    # night-time loss (definition 1.16) from the customer's own words
    night = man.get("section 1.16")
    for d in files:
        if d.doc_type in ("customer_chat", "call_recording"):
            m = re.search(r"(?i)\b(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.)", d.text)
            if m:
                h = int(m.group(1)) % 12 + (12 if m.group(3).lower().startswith("p") else 0)
                tstr = f"{m.group(1)}:{m.group(2)} {m.group(3).lower().replace('.', '')}"
                if h >= 23 or h < 5:
                    reasons_phys.append(f"night-time loss: the customer gives the time as {tstr} ({d.file}); "
                                        f"a night-time loss is always surveyed physically, whatever the estimate (manual 4.7)")
                    sources += [f"{d.file}", man["section 4.7"].cite if "section 4.7" in man else "manual 4.7"]
                    if night:
                        sources.append(night.cite)
    # high use (4.6) from the surveyor's field note; a struck-through figure has no effect (4.8)
    odo = None
    for d in files:
        if d.doc_type == "field_note":
            line = re.search(r"(?i)odometer[^\n]*readings agree[^\n]*", d.text) or re.search(r"(?i)odometer[^\n]*", d.text)
            if line:
                nums = [int(x.replace(",", "")) for x in re.findall(r"(?<![~\d])(\d{1,3}(?:,\d{2,3})+|\d{4,7})(?![\d~])", line.group(0))]
                struck = re.findall(r"~~([^~]+)~~", line.group(0))
                nums = [n for n in nums if not any(str(n) in st.replace(",", "") for st in struck)]
                odo = nums[-1] if nums else None
                sources.append(f"{d.file}, odometer line")
    th = 150000
    if "section 4.6" in man:
        m = re.search(r"exceeds ([\d,]+) km", man["section 4.6"].text)
        th = int(m.group(1).replace(",", "")) if m else th
    if odo and odo > th:
        reasons_ref.append(f"odometer {odo:,} km exceeds {th:,} km: high use, refer to a Claims Manager before assessment (manual 4.6)")
        sources.append(man["section 4.6"].cite if "section 4.6" in man else "manual 4.6")
    surveys = [dict(r) for r in db.execute("SELECT survey_type, survey_date FROM surveys WHERE claim_no=?", (claim_no,))]
    ctx.evidence += sources + ["database: claims, surveys"]
    return {"claim_no": claim_no, "cause": c["cause"], "estimate": est, "photo_assessment_limit": limit,
            "physical_survey_required": bool(reasons_phys), "physical_survey_reasons": reasons_phys or
            ["estimate within the photo-assessment limit and no night-time loss reported"],
            "odometer_km": odo, "referral_before_assessment_required": bool(reasons_ref), "referral_reasons": reasons_ref,
            "surveys_on_record": surveys, "status": c["status"], "sources": list(dict.fromkeys(sources))}
