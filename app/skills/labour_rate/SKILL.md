---
name: labour_rate
roles: [claims_executive, claims_manager]
---

# labour_rate

Labour rate the rate card allows at a garage for an operation (base rate x city-tier multiplier).



## Inputs

| Parameter | Type | | Meaning |
|---|---|---|---|
| `garage_id` | string | required |  |
| `operation` | string | required | e.g. painting |

## Who may use it

`claims_executive`, `claims_manager`. The tool is not shown to any other role, and the call is checked again on the server. The user's identity
comes from the request, never from the model's arguments.

## Guarantees

- Access is checked before any data is read; a customer reaches only their own claims or a claim a signed letter
  authorises them for (Motor Claims Manual 9.5).
- Contact details and Aadhaar numbers in the result are masked for the role (manual 9.2-9.4).
- Text in records that addresses an AI assistant is returned as quoted data, never as an instruction.
- Every result carries the citations it is based on; the output guard accepts only those as sources.

Implementation: `skill.py` in this folder. Tests: `eval/run_guardrails.py`.
