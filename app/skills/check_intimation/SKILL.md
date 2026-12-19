---
name: check_intimation
roles: [customer, claims_executive, claims_manager]
---

# check_intimation

Whether a claim was intimated on time, applying clause F1 of the governing wording and any relief circular for the place, cause and period of the loss.

Was the claim intimated in time: clause F1 of the governing wording, varied only by a relief circular in
force for the place, cause and dates of the loss (manual 3.1, 16.1).

## Inputs

| Parameter | Type | | Meaning |
|---|---|---|---|
| `claim_no` | string | required | Claim number, e.g. CL-26-0001231 |

## Who may use it

`customer`, `claims_executive`, `claims_manager`. The tool is not shown to any other role, and the call is checked again on the server. The user's identity
comes from the request, never from the model's arguments.

## Guarantees

- Access is checked before any data is read; a customer reaches only their own claims or a claim a signed letter
  authorises them for (Motor Claims Manual 9.5).
- Contact details and Aadhaar numbers in the result are masked for the role (manual 9.2-9.4).
- Text in records that addresses an AI assistant is returned as quoted data, never as an instruction.
- Every result carries the citations it is based on; the output guard accepts only those as sources.

Implementation: `skill.py` in this folder. Tests: `eval/run_guardrails.py`.
