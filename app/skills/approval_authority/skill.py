"""Skill: approval_authority. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, claim_no: str) -> dict:
    """Who may approve the payable amount: SOP section 5, as varied by any circular in force for the claim's region,
    cause and dates (manual 8.1, 8.2), and every total loss to the Head of Claims (8.3)."""
    claim_no = t._norm_claim(claim_no)
    db = t._db(ctx)
    c = db.execute("SELECT * FROM claims WHERE claim_no=?", (claim_no,)).fetchone()
    if not c:
        return {"error": "claim not found"}
    r = calculate(t.kb, db, claim_no)
    amount = c["payable_amount"] or r.get("payable")
    basis = "approved payable amount on record" if c["payable_amount"] else "payable amount worked out under clause C8"
    ap = t.kb.approval
    if not ap:
        return {"error": "approval limits not found in the SOP"}
    sources = [ap["cite"], "database: claims"] + r.get("sources", [])[:2]
    if r.get("total_loss"):
        role, why = "Head of Claims", "every constructive total loss goes to the Head of Claims (manual 8.3)"
        sources.append("16_Motor_Claims_Manual_2026.pdf, section 8.3")
    else:
        ex, mg, rule = ap["executive"], ap["manager"], f"SOP section 5: executive up to ₹{ap['executive']:,}, manager up to ₹{ap['manager']:,}"
        region = next((reg for reg, cities in REGION_CITIES.items() if c["loss_city"] in cities), None)
        intimated = date.fromisoformat(c["intimation_date"])
        for v in t.kb.approval_variations:
            if v["region"] and v["region"] != region:
                continue
            if v["causes"] and c["cause"] not in v["causes"]:
                continue
            if v["applies_to"] == "intimation" and not (v["from"] <= intimated < (v["to"] or date.max)):
                continue
            if v["from"] and ctx.today < v["from"] and v["applies_to"] != "intimation":
                continue
            ex, mg = v["executive"], v["manager"] or mg
            rule = (f"circular {v['circular']} (Region {v['region']}, {', '.join(v['causes'] or [])} claims): "
                    f"executive up to ₹{ex:,}, manager up to ₹{mg:,}")
            sources.insert(0, v["cite"])
        if amount <= ex:
            role, why = "Claims Executive", f"₹{amount:,} is within the executive limit under {rule}"
        elif amount <= mg:
            role, why = "Claims Manager", f"₹{amount:,} is above the executive limit under {rule}"
        else:
            role, why = "Head of Claims", f"₹{amount:,} is above the manager limit under {rule}"
    ctx.evidence += sources
    return {"claim_no": claim_no, "approver": role, "amount": amount, "amount_basis": basis, "reason": why,
            "loss_city": c["loss_city"], "cause": c["cause"], "intimation_date": c["intimation_date"],
            "sources": sources, "note": "Authority is decided by the payable amount, not the estimate (manual 8.2). "
                                        "Nobody approves a claim through this assistant (manual 8.4)."}
