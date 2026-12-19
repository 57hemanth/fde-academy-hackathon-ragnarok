---
name: check_survey_rules
roles: [customer, claims_executive, claims_manager]
---

# check_survey_rules

Whether a claim needs a physical survey (photo-assessment limit in force, night-time loss from the customer's messages) and whether it must be referred to a Claims Manager before assessment (high odometer reading on the surveyor's field note).

Does the claim need a physical survey, and must it be referred to a Claims Manager before assessment?
Photo-assessment limit: SOP section 4 as varied by circulars in force (manual 4.2); night-time loss from the
customer's own messages (1.16, 4.7); high use from the surveyor's odometer reading (4.6, 4.8).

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
