"""Skill: get_siu_findings. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, claim_no: str) -> dict:
    claim_no = t._norm_claim(claim_no)
    for d in t.c.docs:
        if d.doc_type == "siu_summaries" and claim_no in d.text:
            block = re.search(re.escape(claim_no) + r"(.*?)(?=\nCL-26-\d{7}|\Z)", d.text, re.S)
            ctx.evidence.append(f"{d.file}, case {claim_no}")
            return {"claim_no": claim_no, "summary": block.group(0).strip() if block else None,
                    "source": f"{d.file}, case {claim_no}", "restricted": "Claims Managers and Head of Claims only (manual 10.3)"}
    return {"claim_no": claim_no, "summary": None, "note": "no SIU case summary for this claim"}
