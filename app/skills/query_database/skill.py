"""Skill: query_database. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, sql: str) -> dict:
    err = check_select(sql, ctx.role)
    if err:
        return {"error": err}
    con = t.connect(ctx.role, ctx.user_id)
    try:
        rows = [dict(r) for r in con.execute(sql).fetchmany(50)]
    except Exception as e:
        return {"error": f"{type(e).__name__}: {e}", "hint": "check table and column names"}
    ctx.evidence.append("database: " + ", ".join(sorted({m.split('.')[-1] for m in re.findall(r'(?i)(?:from|join)\s+([\w.]+)', sql)})))
    return {"rows": json.loads(mask_text(json.dumps(rows, default=str), ctx.role)), "row_count": len(rows),
            "note": "at most 50 rows are returned"}
