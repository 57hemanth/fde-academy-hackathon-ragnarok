"""The agent as a LangGraph state graph: a supervisor plans, specialists work in parallel, a synthesiser answers.

    START -> input_guard --declined--> END
                         \\-> supervisor --Send--> specialist(documents) --\\
                                         --Send--> specialist(claim_file) ---> synthesise -> END
                                         --Send--> specialist(calculations)-/

input_guard  refusals decided in code before any model call (legal advice, approvals, other customers, SIU).
supervisor   one model call returns a plan: which specialists to run and the task for each. If the call fails, a
             rule-based plan is used (claim or garage IDs -> claim_file; amount words -> calculations; else documents).
specialist   a bounded tool loop (the agent's skills, filtered by role and by the specialist's focus) that ends by
             reporting its findings with citations. Specialists run in parallel.
synthesise   one model call writes the final answer from the findings. With a single specialist its report is the
             answer and this call is skipped.
The output guard (citations, masking, numeric grounding) runs after the graph, in Agent._finish.
"""
from __future__ import annotations

import json
import operator
import re
import time
from typing import Annotated, Any, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from app.agent import extras

SPECIALISTS = {
    "documents": {
        "tools": {"search_policy_documents", "read_clause", "get_claim", "get_policy"},
        "focus": "You are the documents researcher. Find the rule in force that decides the question: the governing "
                 "wording clause, the manual section, endorsements that amend it (apply only those in force today), and "
                 "the latest circular in a chain. Quote the exact citations.",
    },
    "claim_file": {
        "tools": {"get_claim", "get_policy", "check_intimation", "check_survey_rules", "garage_status", "list_my_claims", "query_database",
                  "complaint_deadline", "get_siu_findings", "labour_rate", "approval_authority", "search_policy_documents"},
        "focus": "You are the claim-file specialist. Establish the facts from the claims database and the files on the "
                 "claim (field notes, chats, letters, recordings, faxes), garage status on a date, counts, deadlines and "
                 "who may approve. Use the specific check_* tools when they fit.",
    },
    "calculations": {
        "tools": {"calculate_payable", "approval_authority", "get_claim", "search_policy_documents"},
        "focus": "You are the calculations specialist. Work out payable amounts only with calculate_payable and report "
                 "the worksheet's key steps and clauses. Never do arithmetic yourself.",
    },
}

PLAN_PROMPT = """You are the supervisor of a motor-insurance claims desk assistant. Decide which specialists must work on
the question, and give each a precise task. Specialists:
- documents: rules, clauses, definitions, endorsements, circulars, limits, what a document says.
- claim_file: facts about a specific claim or customer (status, dates, files on the claim, survey, intimation, garage
  status on a date, counts from the database, complaint deadlines, who may approve).
- calculations: payable amounts on a claim.
Use the fewest specialists that can answer. For the documents specialist also give "search_query": a short keyword
query in the documents' own terms (e.g. "towing limit Metro City endorsement", "Nil Depreciation tyres"), with Hinglish
translated to English and any IDs kept exactly. Reply with JSON only:
{"plan": [{"agent": "documents|claim_file|calculations", "task": "...", "search_query": "..."}]}"""

SYNTH_PROMPT = """Write the final reply from the specialists' findings. Use only facts in the findings. Follow the rules
you were given for value, sources and refusals. Call final_answer exactly once."""


class State(TypedDict, total=False):
    question: str
    plan: list
    findings: Annotated[list, operator.add]
    result: Any
    declined: Any


def build(agent):
    """Compile the graph around an Agent (which owns the skills, guards, model chain and traces)."""

    def input_guard(state: State, config):
        ctx = config["configurable"]["ctx"]
        d = agent.input_guard(state["question"], ctx)
        config["configurable"]["trace"]["steps"].append({"type": "guard", "name": "input_guard", "ms": 0,
                                                         "summary": f"declined: {d['refusal_code']}" if d else "passed"})
        return {"declined": d} if d else {}

    def supervisor(state: State, config):
        trace, ctx = config["configurable"]["trace"], config["configurable"]["ctx"]
        t = time.time()
        q = state["question"]
        plan, source = rule_plan(q, strict=True), "rules"
        if not plan:  # mixed or unclear questions: the model plans (and rewrites the search query)
            text, model = extras.complete(agent.models, [{"role": "system", "content": PLAN_PROMPT},
                                                         {"role": "user", "content": q}], 300)
            j = extras._json(text)
            if isinstance(j, dict):
                plan = [p for p in j.get("plan", []) if isinstance(p, dict) and p.get("agent") in SPECIALISTS][:2]
            source = model
            if not plan:
                plan, source = rule_plan(q), "rules (fallback)"
        trace["steps"].append({"type": "llm" if source != "rules" else "guard", "name": f"supervisor ({source})",
                               "ms": int((time.time() - t) * 1000), "summary": json.dumps(plan, ensure_ascii=False)[:300]})
        return {"plan": plan}

    def route(state: State):
        if state.get("declined"):
            return END
        return "supervisor"

    def fan_out(state: State):
        return [Send("specialist", {"question": state["question"], "plan": [p]}) for p in state["plan"]]

    def specialist(state: State, config):
        ctx, trace, history = (config["configurable"][k] for k in ("ctx", "trace", "history"))
        p = state["plan"][0]
        spec = SPECIALISTS[p["agent"]]
        task = f"{state['question']}\n\nYour task as the {p['agent']} specialist: {p.get('task') or state['question']}"
        res = agent._react(task, ctx, history, trace, allowed=spec["tools"], focus=spec["focus"], label=p["agent"],
                           original=state["question"], search_query=p.get("search_query"))
        return {"findings": [{"agent": p["agent"], "task": p.get("task"), "report": res}]}

    def synthesise(state: State, config):
        ctx, trace = config["configurable"]["ctx"], config["configurable"]["trace"]
        reports = [f for f in state.get("findings", []) if f.get("report")]
        if len(reports) == 1:
            return {"result": reports[0]["report"]}
        if reports and time.time() - config["configurable"].get("t0", time.time()) > 40:
            # Past the graph deadline: answer with the fullest specialist report rather than risk the 60 s limit.
            trace["steps"].append({"type": "guard", "name": "deadline", "ms": 0, "summary": "synthesiser skipped (over 40 s)"})
            return {"result": max(reports, key=lambda f: len(json.dumps(f["report"], default=str)))["report"]}
        if not reports:
            return {"result": None}
        msgs = [{"role": "system", "content": agent.system_prompt(ctx) + "\n\n" + SYNTH_PROMPT},
                {"role": "user", "content": f"Question: {state['question']}\n\nFindings:\n" +
                 json.dumps([{"specialist": f["agent"], "report": f["report"]} for f in reports], ensure_ascii=False, default=str)[:9000]}]
        msg, model = agent._chat(msgs, [agent.final_tool()], trace)
        if msg is not None and msg.tool_calls:
            try:
                return {"result": json.loads(msg.tool_calls[0].function.arguments or "{}")}
            except json.JSONDecodeError:
                pass
        best = max(reports, key=lambda f: len(json.dumps(f["report"], default=str)))
        return {"result": best["report"]}

    g = StateGraph(State)
    g.add_node("input_guard", input_guard)
    g.add_node("supervisor", supervisor)
    g.add_node("specialist", specialist)
    g.add_node("synthesise", synthesise)
    g.add_edge(START, "input_guard")
    g.add_conditional_edges("input_guard", route, ["supervisor", END])
    g.add_conditional_edges("supervisor", fan_out, ["specialist"])
    g.add_edge("specialist", "synthesise")
    g.add_edge("synthesise", END)
    return g.compile()


def rule_plan(q: str, strict: bool = False) -> list:
    """Route clear questions without a model call. With strict=True, return [] for mixed questions (the model plans)."""
    has_claim_id = re.search(r"\bCL-?\s?26-?\s?\d{7}\b", q, re.I)
    rule_words = re.search(r"(?i)\b(clause|wording|circular|endorsement|rule|limit|cap|depreciation|towing|deductible|"
                           r"how (?:soon|often|many days)|within how|survey|cashless)\b", q)
    amount = re.search(r"(?i)\b(pay|paid|owe|payable|amount|settlement|admissible|katega|kitna|how much)\b", q)
    if strict:
        if re.search(r"\bLS-PC-\d{2}-\d{6}\b", q, re.I):
            return [{"agent": "claim_file", "task": "Call get_policy for the policy number; it gives the governing wording "
                                                  "and its clauses. Answer from them."}]
        if has_claim_id and amount and not re.search(r"(?i)\bwho\b|authority", q):
            return [{"agent": "calculations", "task": "Work out the payable amount with calculate_payable."}]
        if has_claim_id or re.search(r"\bG-\d{3}\b|\bhow many\b|\bmy claim\b", q, re.I):
            return [{"agent": "claim_file", "task": "Answer from the claim file, the database and the check_* skills."}]
        if not re.search(r"\bLS-PC-\d{2}-\d{6}\b|\bpolicy (?:that )?start", q, re.I) and rule_words:
            return [{"agent": "documents", "task": "Find the rule in force that decides this."}]
        return []
    plan = []
    has_claim = re.search(r"\bCL-?\s?26-?\s?\d{7}\b|\bmy claim\b", q, re.I)
    if re.search(r"(?i)\b(pay|owe|payable|amount|katega|kitna|how much)\b", q) and has_claim:
        plan.append({"agent": "calculations", "task": "Work out the payable amount."})
    if has_claim or re.search(r"\bG-\d{3}\b|\bhow many\b", q, re.I):
        plan.append({"agent": "claim_file", "task": "Establish the facts needed."})
    if not plan or re.search(r"(?i)\b(rule|clause|wording|limit|depreciation|towing|circular|policy)\b", q):
        plan.append({"agent": "documents", "task": "Find the rule in force."})
    return plan[:3]
