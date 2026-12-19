"""Skill: labour_rate. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, garage_id: str, operation: str) -> dict:
    gid = re.search(r"G-?\s?(\d{3})", garage_id.upper())
    gid = f"G-{gid.group(1)}" if gid else garage_id
    g = t._db(ctx).execute("SELECT * FROM garages WHERE garage_id=?", (gid,)).fetchone()
    if not g:
        return {"error": f"garage {gid} not found"}
    op = next((k for k in t.kb.labour if k in operation.lower() or operation.lower() in k), None)
    if not op:
        return {"error": f"operation not on the rate card; known: {', '.join(t.kb.labour)}"}
    row = t.kb.labour[op]
    tier = g["city_tier"]
    mult = getattr(t.kb, "labour_multipliers", {}).get(tier)
    rate = round(row["base"] * mult[0]) if mult else row["tiers"].get(tier)
    sources = [row["cite"], mult[1] if mult else row["cite"], "database: garages"]
    ctx.evidence += sources
    return {"garage_id": gid, "garage": g["name"], "city": g["city"], "city_tier": tier, "operation": op,
            "unit": row["unit"], "base_rate": row["base"], "multiplier": mult[0] if mult else None,
            "rate": rate, "rule": "base rate x multiplier for the garage's city tier (manual 12.2)", "sources": sources}
