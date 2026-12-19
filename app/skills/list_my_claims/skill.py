"""Skill: list_my_claims. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx) -> dict:
    db = t._db(ctx)
    rows = [dict(r) for r in db.execute(
        "SELECT c.claim_no, c.status, c.loss_date, c.cause FROM claims c JOIN policies p USING(policy_no) WHERE p.customer_id=? ORDER BY c.loss_date",
        (ctx.user_id,))]
    open_ = [r for r in rows if r["status"] not in ("settled", "rejected")]
    ctx.evidence.append("database: claims, policies")
    return {"claims": rows, "open_claims": [r["claim_no"] for r in open_],
            "rule": "If the customer has more than one open claim and did not say which, ask which one and list them (manual 14.5)."}
