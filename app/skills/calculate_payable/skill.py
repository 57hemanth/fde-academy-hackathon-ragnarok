"""Skill: calculate_payable. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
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
    ok, why = t._claim_access(ctx, claim_no)
    if not ok:
        return {"access": "denied", "reason": why, "refuse": True}
    r = calculate(t.kb, t._db(ctx), claim_no)
    if "error" in r:
        return r
    ctx.evidence += r["sources"] + ["database: claims, claim_items, policies"]
    ctx.facts["worksheet"] = r
    ctx.facts.setdefault("flags", []).extend(r["flags"])
    slim = {k: r[k] for k in ("claim_no", "wording_version", "wording_file", "policy_start", "vehicle_age_months",
                              "total_loss", "payable", "notes", "flags", "sources", "addons")}
    slim["parts"] = [f"{x['part']} ({x['material']}): ₹{x['part_cost']:,} at {x['rate']} -> ₹{x['after_depreciation']:,.0f} + labour ₹{x['labour']:,}"
                     for x in r["rows"]]
    slim["deductibles"] = [f"{d['name']}: ₹{d['amount']:,} ({d['clause']})" for d in r["deductibles"]]
    return slim
