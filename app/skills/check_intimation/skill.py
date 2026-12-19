"""Skill: check_intimation. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, claim_no: str) -> dict:
    """Was the claim intimated in time: clause F1 of the governing wording, varied only by a relief circular in
    force for the place, cause and dates of the loss (manual 3.1, 16.1)."""
    claim_no = t._norm_claim(claim_no)
    ok, why = t._claim_access(ctx, claim_no)
    if not ok:
        return {"access": "denied", "reason": why, "refuse": True}
    c = dict(t._db(ctx).execute("SELECT c.*, p.start_date FROM claims c JOIN policies p USING(policy_no) WHERE claim_no=?",
                                   (claim_no,)).fetchone())
    w = t.kb.wording_for(date.fromisoformat(c["start_date"]))
    loss, intim = date.fromisoformat(c["loss_date"]), date.fromisoformat(c["intimation_date"])
    n, unit = w.intimation.value
    limit_days, rule, sources = (n / 24 if unit == "hours" else n), f"clause F1 of wording {w.version}: within {n} {unit}", [w.intimation.cite]
    for d in t.c.docs:
        if d.doc_type != "circular" or d.status not in ("in_force", "lapsed"):
            continue
        m = re.search(r"intimated within (\d+) days of the loss is treated as\s+intimated on time", " ".join(d.text.split()))
        if not m:
            continue
        in_period = d.effective_from and d.effective_to and d.effective_from <= loss <= d.effective_to
        in_place = (not d.cities) or c["loss_city"] in d.cities
        flood = c["cause"].startswith("flood") or not re.search(r"rainfall|flood", d.text, re.I)
        if in_period and in_place and flood:
            limit_days = int(m.group(1))
            para = next((ch for ch in t.c.chunks if ch.doc_id == d.doc_id and m.group(0)[:25] in " ".join(ch.text.split())), None)
            rule = f"relief circular {d.number}: within {limit_days} days for {', '.join(d.cities)} losses {d.effective_from:%d %b}–{d.effective_to:%d %b %Y}"
            sources = [para.cite if para else d.file] + sources
    days = (intim - loss).days
    on_time = days <= limit_days
    ctx.evidence += sources + ["database: claims"]
    return {"claim_no": claim_no, "loss_date": str(loss), "intimation_date": str(intim), "days_after_loss": days,
            "cause": c["cause"], "loss_city": c["loss_city"], "rule_applied": rule, "on_time": on_time,
            "status": c["status"], "sources": sources,
            "note": "A late claim is referred to a Claims Manager, never rejected by an executive (manual 3.3)."}
