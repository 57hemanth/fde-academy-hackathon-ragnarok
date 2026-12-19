"""Skill: get_policy. See SKILL.md in this folder for what it does, who may use it and how it is tested."""
from __future__ import annotations

import re
from datetime import date

from app.skills.common import Ctx


def run(t, ctx: Ctx, policy_no: str) -> dict:
    m = re.search(r"LS-PC-(\d{2})-(\d{6})", policy_no.upper())
    if not m:
        return {"error": "policy numbers look like LS-PC-26-015836"}
    pno = m.group(0)
    if ctx.role == "customer" and pno not in ctx.owned_policies:
        return {"access": "denied", "reason": "This policy belongs to another customer.", "refuse": True}
    p = t._db(ctx).execute("SELECT * FROM policies WHERE policy_no=?", (pno,)).fetchone()
    if not p:
        return {"error": f"policy {pno} not found"}
    p = dict(p)
    w = t.kb.wording_for(date.fromisoformat(p["start_date"]))
    clauses = {}
    if w:
        for lab in ("clause A2", "clause F1", "clause C4A", "clause G2"):
            ch = w.clauses.get(lab)
            if ch:
                clauses[ch.cite] = " ".join(ch.text.split())[:400]
                ctx.evidence.append(ch.cite)
    ctx.evidence.append("database: policies")
    out = {"policy_no": pno, "start_date": p["start_date"], "end_date": p["end_date"],
           "governing_wording": w.version if w else None, "wording_file": w.doc.file if w else None,
           "why": f"the policy started on {p['start_date']}, so clause A2 gives wording {w.version if w else '?'} for its whole year",
           "intimation_limit": f"{w.intimation.value[0]} {w.intimation.value[1]}" if w and w.intimation else None,
           "intimation_cite": w.intimation.cite if w and w.intimation else None,
           "addons": p["addons"], "make_model": f"{p['make']} {p['model']}", "key_clauses": clauses}
    if ctx.role != "customer":
        out["customer_id"] = p["customer_id"]
    return out
