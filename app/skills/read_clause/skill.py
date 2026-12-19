"""Skill: read_clause. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, cite: str) -> dict:
    want = cite.lower().replace(" ", "")
    for ch in t.c.chunks:
        if ch.cite.lower().replace(" ", "") == want or want in ch.cite.lower().replace(" ", ""):
            d = t.c.doc_by_id[ch.doc_id]
            if not t.r.allowed(t.c.chunks.index(ch), ctx.role, None, True, ctx.owned_claims)[0]:
                return {"error": "not available to this role"}
            ctx.evidence.append(ch.cite)
            links = [{"type": e["type"], "to": t.c.chunk_by_id[e["dst"]].cite, "via": e.get("via"), "status": e.get("status")}
                     for e in t.r.neighbors.get(ch.chunk_id, []) if e["type"] != "uses_term"][:8]
            text, _ = neutralise(mask_text(ch.text, ctx.role))
            return {"cite": ch.cite, "text": text, "document_status": d.status, "status_reason": d.status_reason,
                    "linked": links}
    return {"error": f"no clause matches '{cite}'", "hint": "use search_policy_documents first and copy a cite"}
