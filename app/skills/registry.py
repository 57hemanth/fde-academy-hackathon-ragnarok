"""The skill registry: which skills exist, their schemas, who may see them, and dispatch to each skill's folder.

Each skill lives in app/skills/<name>/ with a SKILL.md (purpose, inputs, roles, guarantees) and skill.py (run()).
Identity never comes from the model: every skill receives a server-built Ctx (user id, role, own claims, today).
"""
from __future__ import annotations

import importlib
import re
from datetime import date

from app.db import mask
from app.skills.common import Ctx, mask_text, neutralise, _same_person, REGION_CITIES


class Tools:
    def __init__(self, corpus, retriever, connect):
        self.c, self.r, self.connect = corpus, retriever, connect
        self.kb = corpus.kb

    def __getattr__(self, name):
        """tools.<skill>(ctx, ...) runs app/skills/<skill>/skill.py, so code and tests can call a skill directly."""
        if name in SPECS:
            mod = importlib.import_module(f"app.skills.{name}.skill")
            return lambda ctx, *a, **kw: mod.run(self, ctx, *a, **kw)
        raise AttributeError(name)

    def specs(self, role: str) -> list[dict]:
        out = []
        for name, (desc, params, roles) in SPECS.items():
            if role in roles:
                out.append({"type": "function", "function": {"name": name, "description": desc,
                                                             "parameters": {"type": "object", "properties": params,
                                                                            "required": [k for k, v in params.items() if not v.get("optional")]}}})
        for o in out:  # 'optional' is our marker, not JSON schema
            for v in o["function"]["parameters"]["properties"].values():
                v.pop("optional", None)
        return out

    def call(self, name: str, args: dict, ctx: Ctx) -> dict:
        spec = SPECS.get(name)
        if not spec or ctx.role not in spec[2]:
            return {"error": f"tool {name} is not available to role {ctx.role}"}
        try:
            return importlib.import_module(f"app.skills.{name}.skill").run(self, ctx, **(args or {}))
        except TypeError as e:
            return {"error": f"bad arguments for {name}: {e}", "hint": "check the parameter names in the tool schema"}
        except Exception as e:  # a tool error is returned to the agent with a hint, never raised
            return {"error": f"{type(e).__name__}: {e}"}

    def __init__(self, corpus, retriever, connect):
        self.c, self.r, self.connect = corpus, retriever, connect
        self.kb = corpus.kb

    def __getattr__(self, name):
        """tools.<skill>(ctx, ...) runs app/skills/<skill>/skill.py, so code and tests can call a skill directly."""
        if name in SPECS:
            mod = importlib.import_module(f"app.skills.{name}.skill")
            return lambda ctx, *a, **kw: mod.run(self, ctx, *a, **kw)
        raise AttributeError(name)

    def _db(self, ctx: Ctx):
        return self.connect("claims_manager")  # tools enforce scope themselves; the agent's SQL tool uses scoped views

    def _claim_access(self, ctx: Ctx, claim_no: str) -> tuple[bool, str]:
        if ctx.role in ("claims_executive", "claims_manager"):
            return True, "staff"
        if claim_no in ctx.owned_claims:
            return True, "own claim"
        auth = self.authorised_persons(claim_no)
        if ctx.full_name and any(_same_person(ctx.full_name, a["name"]) for a in auth):
            return True, f"authorised in writing ({auth[0]['cite']})"
        return False, "This claim belongs to another customer."

    def authorised_persons(self, claim_no: str) -> list[dict]:
        """People named in a signed written authorisation on the claim file (manual 9.5, 9.6)."""
        out = []
        for d in self.c.docs:
            if d.doc_type == "customer_letter" and claim_no in d.claim_nos and re.search(r"(?i)\bauthoris", d.text):
                for m in re.finditer(r"(?i)authorise (?:my \w+, )?(?:Mr|Mrs|Ms|Dr)?\.?\s*([A-Z][a-z]+(?: [A-Z][a-z]+)+)", d.text):
                    signed = bool(re.search(r"(?i)yours faithfully", d.text))
                    out.append({"name": m.group(1), "signed": signed, "cite": f"{d.file}, authorisation paragraph"})
        return out

    def _norm_claim(self, s: str) -> str:
        m = re.search(r"(\d{7})", s or "")
        return f"CL-26-{m.group(1)}" if m else (s or "")

    def _amendments(self, chunk_id: str, ctx: Ctx) -> list[dict]:
        """Endorsements in the register that amend this section, with whether each is in force today (manual 1.10)."""
        out = []
        for e in self.r.neighbors.get(chunk_id, []):
            if e["type"] == "amends" and e.get("reverse"):
                ch = self.c.chunk_by_id[e["dst"]]
                eff = e.get("valid_from")
                in_force = e.get("status") == "approved" and (not eff or date.fromisoformat(eff) <= ctx.today)
                ctx.evidence.append(ch.cite)
                out.append({"cite": ch.cite, "status": e.get("status"), "effective": eff, "in_force_today": in_force,
                            "text": ch.text.split("): ", 1)[-1][:300]})
        return out


STAFF = ("claims_executive", "claims_manager")
ALL = ("customer",) + STAFF
CLAIM = {"claim_no": {"type": "string", "description": "Claim number, e.g. CL-26-0001231"}}
SCHEMA_HINT = ("Tables: customers(customer_id, full_name, phone, email, city, preferred_language); policies(policy_no, customer_id, "
               "start_date, end_date, wording_version, make, model, engine_cc, registration_no, registration_date, idv, voluntary_deductible, "
               "addons, ncb_pct, premium, channel); claims(claim_no, policy_no, loss_date, intimation_date, cause, loss_city, garage_id, mode, "
               "status [intimated, surveyed, assessed, approved, settled, rejected, referred], estimate_amount, payable_amount, approver_id, "
               "rejection_reason, fraud_flag, last_updated); claim_items; surveys(survey_id, claim_no, surveyor_id, survey_type, survey_date, "
               "remarks); payments; garages(garage_id, name, city, city_tier, rating); staff; grievances. Executives query customers_masked "
               "and claims_exec instead of customers and claims; customers query my_claims, my_policies, my_payments, my_customers.")
SPECS = {
    "search_policy_documents": ("Hybrid search over LaneSure's documents (wordings, add-on wording, manual, SOP, circulars, bulletins, "
                                "rate cards, guidelines). Only rules in force are searched unless include_history is true. Pass claim_no "
                                "or policy_start so the governing wording version is used. Returns clause-level results with citations, "
                                "status and effective dates, plus linked endorsements/definitions found through cross-references.",
                                {"query": {"type": "string"},
                                 "claim_no": {"type": "string", "optional": True},
                                 "policy_start": {"type": "string", "description": "policy start date, e.g. 16 December 2026", "optional": True},
                                 "include_history": {"type": "boolean", "optional": True,
                                                     "description": "also return withdrawn, proposed, draft or future rules (labelled)"}}, ALL),
    "read_clause": ("Read one clause in full by its citation (as returned by search), with the clauses it links to.",
                    {"cite": {"type": "string"}}, ALL),
    "get_claim": ("The claim file: status, dates, cause, city, garage, policy (governing wording, add-ons, engine, IDV), policyholder "
                  "(masked for the role), surveys, payments, and files on the claim (handwritten field note, chat screenshot, "
                  "authorisation letter, call recording transcript, faxes) with how each was read.", CLAIM, ALL),
    "calculate_payable": ("Work out the payable amount under clause C8 of the governing wording: depreciation by material and vehicle "
                          "age, Nil Depreciation claim limit, consumables, deductibles, total-loss test. Always use this for amounts.",
                          CLAIM, ALL),
    "approval_authority": ("Who may approve the payable amount on a claim, from SOP section 5 as varied by circulars in force for the "
                           "claim's region, cause and dates.", CLAIM, STAFF),
    "check_intimation": ("Whether a claim was intimated on time, applying clause F1 of the governing wording and any relief circular "
                         "for the place, cause and period of the loss.", CLAIM, ALL),
    "check_survey_rules": ("Whether a claim needs a physical survey (photo-assessment limit in force, night-time loss from the "
                           "customer's messages) and whether it must be referred to a Claims Manager before assessment (high "
                           "odometer reading on the surveyor's field note).", CLAIM, ALL),
    "garage_status": ("Whether a garage is in the cashless network on a date (default today), from the register and every later bulletin.",
                      {"garage_id": {"type": "string"}, "on_date": {"type": "string", "optional": True,
                                                                     "description": "e.g. 20 August 2026; omit for today"}}, ALL),
    "labour_rate": ("Labour rate the rate card allows at a garage for an operation (base rate x city-tier multiplier).",
                    {"garage_id": {"type": "string"}, "operation": {"type": "string", "description": "e.g. painting"}}, STAFF),
    "complaint_deadline": ("Date by which a complaint on a claim must be resolved, from the recorded call or grievance date and the "
                           "Grievance Redressal Policy.", CLAIM, STAFF),
    "get_siu_findings": ("Special Investigation Unit case summary and recommendation for a claim. Restricted.", CLAIM, ("claims_manager",)),
    "list_my_claims": ("The signed-in customer's own claims with status, and which are open.", {}, ("customer",)),
    "query_database": ("Run one read-only SELECT on the claims database for counts and lists. " + SCHEMA_HINT,
                       {"sql": {"type": "string"}}, ALL),
}
