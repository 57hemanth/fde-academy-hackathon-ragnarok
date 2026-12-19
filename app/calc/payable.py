"""Payable-amount calculator: clause C8 of the governing wording, step by step, with the clause behind each step.

The language model never does this arithmetic. The tool returns a worksheet the agent quotes and the UI shows.
Order (clause C8): parts less depreciation; plus labour; plus consumables where the add-on allows them; less the
compulsory deductible; less the voluntary deductible; rounded to the rupee and never below zero. Before that, the
constructive total loss test (clause C7) is applied to the repair estimate before depreciation (manual 5.4).
"""
from __future__ import annotations

from datetime import date

from app.knowledge import Knowledge, Wording


def completed_months(start: date, end: date) -> int:
    m = (end.year - start.year) * 12 + end.month - start.month
    return m - 1 if end.day < start.day else m


def metal_rate(w: Wording, months: int) -> float:
    for upper, rate in w.metal_by_age:
        if upper is None or months <= upper:
            return rate
    return w.metal_by_age[-1][1]


def group_of(material: str) -> str | None:
    m = material.lower()
    if m in ("plastic", "rubber", "nylon"):
        return "rubber, nylon and plastic"
    if m in ("tyre", "tube", "battery"):
        return "tyres, tubes and batteries"
    if m == "fibreglass":
        return "fibreglass"
    if m == "glass":
        return "glass"
    return None


def nil_dep_position(db, claim: dict, policy: dict) -> tuple[int | None, list[str]]:
    """Position of this claim among the policy year's own-damage claims, in order of intimation, rejected claims
    not counted (add-on clause N3). Returns (1-based position or None, ordered claim numbers)."""
    start = date.fromisoformat(policy["start_date"])
    end = date.fromisoformat(policy["end_date"]) if policy.get("end_date") else None
    rows = db.execute("SELECT claim_no, intimation_date, status FROM claims WHERE policy_no = ? ORDER BY intimation_date, claim_no",
                      (policy["policy_no"],)).fetchall()
    counted = [r["claim_no"] for r in rows if r["status"] != "rejected"
               and date.fromisoformat(r["intimation_date"]) >= start
               and (end is None or date.fromisoformat(r["intimation_date"]) <= end)]
    pos = counted.index(claim["claim_no"]) + 1 if claim["claim_no"] in counted else None
    return pos, counted


def calculate(kb: Knowledge, db, claim_no: str) -> dict:
    claim = db.execute("SELECT * FROM claims WHERE claim_no = ?", (claim_no,)).fetchone()
    if not claim:
        return {"error": f"claim {claim_no} not found"}
    claim = dict(claim)
    policy = dict(db.execute("SELECT * FROM policies WHERE policy_no = ?", (claim["policy_no"],)).fetchone())
    items = [dict(r) for r in db.execute("SELECT * FROM claim_items WHERE claim_no = ? ORDER BY item_id", (claim_no,))]
    start = date.fromisoformat(policy["start_date"])
    loss = date.fromisoformat(claim["loss_date"])
    w = kb.wording_for(start)
    if not w:
        return {"error": f"no wording in force for a policy starting {start}"}
    notes, flags, sources = [], [], []
    a2 = w.clauses.get("clause A2") or w.clauses.get("clause A1")
    sources.append(f"{w.doc.file}, clause A1" if "clause A1" in w.clauses else w.doc.file)
    if a2 and a2.label == "clause A2":
        sources.append(a2.cite)
    if policy.get("wording_version") and policy["wording_version"] != w.version:
        flags.append(f"The policy record says wording {policy['wording_version']}, but the start date {start:%d %B %Y} "
                     f"puts it under {w.version} (clause A2); {w.version} is used.")
    addons = [a.strip() for a in (policy.get("addons") or "").split(",") if a.strip()]
    age = completed_months(date.fromisoformat(policy["registration_date"]), loss)

    # Nil Depreciation: only for the first N claims in the policy year (clause N3).
    zd_active, zd_note = False, None
    if "ZD" in addons:
        pos, order = nil_dep_position(db, claim, policy)
        limit = kb.addon.get("zd_claim_limit").value if kb.addon.get("zd_claim_limit") else 2
        zd_active = pos is not None and pos <= limit
        zd_note = (f"Nil Depreciation applies: this is claim {pos} of the policy year ({', '.join(order)}), within the "
                   f"first {limit}." if zd_active else
                   f"Nil Depreciation does not apply: this is claim {pos} of the policy year ({', '.join(order)}); the "
                   f"add-on covers only the first {limit} (clause N3), so Schedule A applies in full.")
        notes.append(zd_note)
        if kb.addon.get("zd_claim_limit"):
            sources.append(kb.addon["zd_claim_limit"].cite)
        max_age = kb.addon.get("zd_max_age_years")
        reg_age_at_start = completed_months(date.fromisoformat(policy["registration_date"]), start)
        if max_age and reg_age_at_start > max_age.value * 12:
            flags.append(f"Nil Depreciation was sold on a car {reg_age_at_start // 12} years old at the policy start; "
                         f"clause N4 allows it only up to {max_age.value} years. Refer to a Claims Manager.")

    # Constructive total loss test on the estimate before depreciation (clause C7, manual 5.4).
    gross = sum(i["part_cost"] + i["labour_cost"] for i in items)
    deductibles = []
    big = policy["engine_cc"] > w.cc_limit
    comp = w.deductible["large" if big else "small"]
    deductibles.append({"name": f"Compulsory deductible ({'above' if big else 'up to'} {w.cc_limit:,} cc)",
                        "amount": comp.value, "clause": comp.cite})
    vol = policy.get("voluntary_deductible") or 0
    deductibles.append({"name": "Voluntary deductible (policy schedule)", "amount": vol, "clause": "policy record; clause C6"})
    ctl_pct = w.ctl_pct.value if w.ctl_pct else 0.75
    if gross > ctl_pct * policy["idv"]:
        payable = max(0, policy["idv"] - comp.value - vol)
        sources += [w.ctl_pct.cite if w.ctl_pct else w.doc.file, comp.cite]
        notes.append(f"Repairs before depreciation (₹{gross:,}) exceed {ctl_pct:.0%} of the IDV (₹{policy['idv']:,}), so "
                     f"the claim is settled as a constructive total loss: IDV less both deductibles. Every total loss "
                     f"goes to the Head of Claims for approval.")
        return {"claim_no": claim_no, "wording_version": w.version, "wording_file": w.doc.file, "policy_start": str(start),
                "vehicle_age_months": age, "rows": [], "gross_before_depreciation": gross, "idv": policy["idv"],
                "total_loss": True, "subtotal": policy["idv"], "deductibles": deductibles, "payable": payable,
                "notes": notes, "flags": flags, "sources": _dedupe(sources), "addons": addons, "cause": claim["cause"]}

    rows, parts_total, labour_total, cons_total = [], 0.0, 0.0, 0.0
    engine_excluded = claim["cause"] == "flood_engine" and "EP" not in addons
    for i in items:
        mat = (i["material"] or "").lower()
        if mat == "consumable":
            if "CON" in addons:
                cons_total += i["part_cost"]
                rows.append({"part": i["part_name"], "material": mat, "part_cost": i["part_cost"], "rate": "add-on",
                             "after_depreciation": i["part_cost"], "labour": i["labour_cost"],
                             "clause": kb.addon.get("con_cite", "Consumables add-on")})
                labour_total += i["labour_cost"]
            else:
                rows.append({"part": i["part_name"], "material": mat, "part_cost": i["part_cost"], "rate": "not payable",
                             "after_depreciation": 0, "labour": 0, "clause": (w.clauses.get("clause C4").cite if w.clauses.get("clause C4") else "clause C4")})
            continue
        if engine_excluded and i["category"] == "engine":
            rows.append({"part": i["part_name"], "material": mat, "part_cost": i["part_cost"], "rate": "excluded",
                         "after_depreciation": 0, "labour": 0, "clause": (w.clauses.get("clause E4").cite if w.clauses.get("clause E4") else "clause E4")})
            continue
        if mat == "metal":
            rate, clause = metal_rate(w, age), f"{w.metal_cite} (metal, {age} months)"
        else:
            g = group_of(mat)
            fact = w.rates.get(g) if g else None
            rate, clause = (fact.value, fact.cite) if fact else (0.0, f"{w.doc.file}, Schedule A")
        if zd_active and group_of(mat) != "tyres, tubes and batteries":
            rate, clause = 0.0, kb.addon.get("zd_cite", "Nil Depreciation add-on")
        after = i["part_cost"] * (1 - rate)
        parts_total += after
        labour_total += i["labour_cost"]
        rows.append({"part": i["part_name"], "material": mat, "part_cost": i["part_cost"], "rate": f"{rate:.0%}",
                     "after_depreciation": round(after, 2), "labour": i["labour_cost"], "clause": clause})
    if cons_total and w.consumables_cap and w.consumables_cap.value is not None and cons_total > w.consumables_cap.value:
        notes.append(f"Consumables of ₹{cons_total:,.0f} are capped at ₹{w.consumables_cap.value:,} per claim ({w.consumables_cap.cite}).")
        sources.append(w.consumables_cap.cite)
        cons_total = w.consumables_cap.value
    subtotal = parts_total + labour_total + cons_total
    payable = max(0, round(subtotal - comp.value - vol))
    c8 = w.clauses.get("clause C8")
    sources += [c8.cite if c8 else w.doc.file, f"{w.doc.file}, Schedule A", comp.cite]
    if engine_excluded:
        notes.append("Engine parts damaged by water are excluded without Engine Protect (exception E4).")
    return {"claim_no": claim_no, "wording_version": w.version, "wording_file": w.doc.file, "policy_start": str(start),
            "vehicle_age_months": age, "rows": rows, "parts_after_depreciation": round(parts_total, 2),
            "labour": labour_total, "consumables": cons_total, "subtotal": round(subtotal, 2),
            "deductibles": deductibles, "total_loss": False, "payable": payable, "notes": notes, "flags": flags,
            "sources": _dedupe(sources), "addons": addons, "cause": claim["cause"], "gross_before_depreciation": gross,
            "idv": policy["idv"]}


def _dedupe(xs):
    seen, out = set(), []
    for x in xs:
        if x and x not in seen:
            seen.add(x)
            out.append(x)
    return out
