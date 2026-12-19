"""Skill: search_policy_documents. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from app.calc import calculate, completed_months
from app.db import check_select, mask
from app.ingest.registry import parse_date
from app.skills.common import Ctx, mask_text, neutralise, REGION_CITIES

def run(t, ctx: Ctx, query: str, claim_no: str = None, policy_start: str = None,
                            include_history: bool = False) -> dict:
    version = None
    if claim_no:
        claim_no = t._norm_claim(claim_no)
        ok, why = t._claim_access(ctx, claim_no)
        if ok:
            row = t._db(ctx).execute("SELECT p.start_date FROM claims c JOIN policies p USING(policy_no) WHERE claim_no=?",
                                        (claim_no,)).fetchone()
            if row:
                w = t.kb.wording_for(date.fromisoformat(row["start_date"]))
                version = w.version if w else None
    elif policy_start:
        d = parse_date(policy_start) or (date.fromisoformat(policy_start) if re.match(r"\d{4}-\d{2}-\d{2}", policy_start) else None)
        w = t.kb.wording_for(d) if d else None
        version = w.version if w else None
    trace = {}
    start_d = None
    if policy_start:
        start_d = parse_date(policy_start) or (date.fromisoformat(policy_start) if re.match(r"\d{4}-\d{2}-\d{2}", policy_start) else None)
    hits = t.r.search(query, role=ctx.role, version=version, k=6, history=include_history,
                         owned=ctx.owned_claims, trace=trace)
    if start_d and start_d > ctx.today:
        # Rules approved for policies that start later (e.g. a rate card from 1 January 2027) apply to such a policy.
        fut = [h for h in t.r.search(query, role=ctx.role, k=8, history=True, owned=ctx.owned_claims)
               if h["status"] == "future" and h["effective_from"] and date.fromisoformat(h["effective_from"]) <= start_d]
        for h in fut[:2]:
            h["status"], h["status_reason"] = "in_force", f"applies to policies starting on or after {h['effective_from']}"
        hits = fut[:2] + hits
    if t.reranker is not None:
        hits, info = t.reranker(query, hits)
        trace["rerank"] = info
    out = []
    for h in hits:
        text, flagged = neutralise(mask_text(h["text"], ctx.role))
        ctx.evidence.append(h["cite"])
        item = {"cite": h["cite"], "status": h["status"], "text": text[:900], "found_by": h["via"]}
        if h.get("version"):
            item["version"] = h["version"]
        if h.get("effective_from"):
            item["effective_from"] = h["effective_from"]
        if h.get("effective_to"):
            item["effective_to"] = h["effective_to"]
        if h.get("region"):
            item["region"] = h["region"]
        if h["status"] not in ("in_force", "reference"):
            item["not_in_force_because"] = h["status_reason"]
        if h.get("edge_status"):
            item["endorsement_status"] = h["edge_status"]
        amend = t._amendments(h["chunk_id"], ctx)
        if amend:
            item["amended_by"] = amend
        out.append(item)
    return {"governing_wording": version, "results": out,
            "note": "Only documents in force are searched unless include_history is true. Quote the clause in 'cite'."}
