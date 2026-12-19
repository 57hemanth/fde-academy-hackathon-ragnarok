"""Skill: complaint_deadline. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, claim_no: str) -> dict:
    """When must a complaint be resolved: the date it was raised (a recorded call counts from the call date,
    manual 11.2) plus the resolution period in the Grievance Redressal Policy."""
    claim_no = t._norm_claim(claim_no)
    raised, source = None, None
    for d in t.c.docs:
        if d.doc_type == "call_recording" and claim_no in d.claim_nos:
            m = re.search(r"(?i)(?:today|on)[^.]*?(\d{1,2})(?:st|nd|rd|th)? (?:of )?(January|February|March|April|May|June|July|August|September|October|November|December)", d.text)
            if m:
                raised = parse_date(f"{m.group(1)} {m.group(2)} {ctx.today.year}")
                if raised and raised > ctx.today:
                    raised = raised.replace(year=ctx.today.year - 1)
                source = f"{d.file}, call transcript ({m.group(0).strip()[:60]})"
    g = t._db(ctx).execute("SELECT raised_on, channel FROM grievances WHERE claim_no=? ORDER BY raised_on", (claim_no,)).fetchone()
    if not raised and g:
        raised, source = date.fromisoformat(g["raised_on"]), "database: grievances"
    days = t.kb.grievance_days
    if not raised or not days:
        return {"error": "no complaint date or no grievance timeline found"}
    due = raised + timedelta(days=days.value)
    ctx.evidence += [source, days.cite]
    return {"claim_no": claim_no, "complaint_raised_on": raised.strftime("%d %B %Y"), "resolve_within_days": days.value,
            "resolve_by": due.strftime("%d %B %Y"), "sources": [source, days.cite, "16_Motor_Claims_Manual_2026.pdf, section 11.2"]}
