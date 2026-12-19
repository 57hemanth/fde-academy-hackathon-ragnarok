---
name: search_policy_documents
roles: [customer, claims_executive, claims_manager]
---

# search_policy_documents

Hybrid search over LaneSure's documents (wordings, add-on wording, manual, SOP, circulars, bulletins, rate cards, guidelines). Only rules in force are searched unless include_history is true. Pass claim_no or policy_start so the governing wording version is used. Returns clause-level results with citations, status and effective dates, plus linked endorsements/definitions found through cross-references.



## Inputs

| Parameter | Type | | Meaning |
|---|---|---|---|
| `query` | string | required |  |
| `claim_no` | string | optional |  |
| `policy_start` | string | optional | policy start date, e.g. 16 December 2026 |
| `include_history` | boolean | optional | also return withdrawn, proposed, draft or future rules (labelled) |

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
