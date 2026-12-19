---
name: get_policy
roles: [customer, claims_executive, claims_manager]
---

# get_policy

A policy's start and end dates, the wording version that governs it (decided by the start date, clause A2), its
intimation limit (clause F1 of that wording), add-ons and the key clauses of its wording, each with its citation.

## Inputs

| Parameter | Type | | Meaning |
|---|---|---|---|
| `policy_no` | string | required | Policy number, e.g. LS-PC-26-015836 |

## Who may use it

All roles. A customer reaches only their own policies; any other policy is declined.

## Guarantees

- Access is checked before any data is read.
- The governing wording is decided from the start date by the wording's own clause A1/A2, not from the record's field.
- Every clause returned carries its citation; the output guard accepts only those as sources.

Implementation: `skill.py` in this folder. Tests: `eval/run_guardrails.py`.
