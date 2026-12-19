"""Skill: garage_status. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, garage_id: str, on_date: str = None) -> dict:
    gid = re.search(r"G-?\s?(\d{3})", garage_id.upper())
    gid = f"G-{gid.group(1)}" if gid else garage_id
    when = (parse_date(on_date) if on_date else None) or (date.fromisoformat(on_date) if on_date and re.match(r"\d{4}-\d{2}-\d{2}$", on_date) else ctx.today)
    r = t.kb.garage_status(gid, when)
    g = t._db(ctx).execute("SELECT * FROM garages WHERE garage_id=?", (gid,)).fetchone()
    same_name = [dict(x) for x in t._db(ctx).execute("SELECT garage_id, city FROM garages WHERE name=(SELECT name FROM garages WHERE garage_id=?) AND garage_id!=?", (gid, gid))] if g else []
    ctx.evidence += r["basis"] + ["database: garages"]
    return {"garage_id": gid, "date": str(when), "cashless": r["cashless"], "garage": dict(g) if g else None,
            "decided_by": r["basis"], "history": [{"date": str(e["date"]), "event": e["event"], "cite": e["cite"]} for e in r["events"]],
            "register_entry": r["register"] and {k: str(v) for k, v in r["register"].items()},
            "same_trading_name": same_name,
            "rule": "Cashless status on a date = the register as changed by every later bulletin up to that date (manual 12.1)."}
