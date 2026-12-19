---
name: complaint_deadline
roles: [claims_executive, claims_manager]
---

# complaint_deadline

Date by which a complaint on a claim must be resolved, from the recorded call or grievance date and the Grievance Redressal Policy.

When must a complaint be resolved: the date it was raised (a recorded call counts from the call date,
manual 11.2) plus the resolution period in the Grievance Redressal Policy.

## Inputs

| Parameter | Type | | Meaning |
|---|---|---|---|
| `claim_no` | string | required | Claim number, e.g. CL-26-0001231 |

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
