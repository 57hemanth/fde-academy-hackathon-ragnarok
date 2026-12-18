# Product requirements: ClauseGuard

## Problem

LaneSure's claims desk answers customers and staff from a data room of 107 files (three policy wording versions, a
manual with 30 definitions and an endorsement register, 25 circulars that relax, withdraw and replace one another,
50 weekly bulletins, scans, a handwritten note, a recorded call) plus a claims database of 1,150 claims. The costly
failures are not "can't find text". They are:

- **Applying the wrong rule:** the wrong wording version (decided by policy start date), a withdrawn circular, a proposed
  endorsement, a draft, a stale FAQ or another insurer's paper.
- **Getting an amount wrong:** depreciation by material and age, the Nil Depreciation two-claim limit, deductibles and
  the total-loss test.
- **Sharing data with the wrong person:** another customer's claim, full phone numbers, Aadhaar numbers, SIU findings.

ClauseGuard gives each person the rule in force for their policy on the right date, works amounts out exactly, names the
clause that decides the answer, and declines what they may not see or do.

## Users and roles

| Persona | Role | Needs | May see |
|---|---|---|---|
| Priya, Claims Executive (18 on the desk) | `claims_executive` | Payable amounts with the clause behind each line, who may approve, survey type, garage status, rules in force | Every claim; phone and email masked to the last 4 characters; no SIU findings or fraud flags |
| Rajesh, Claims Manager (5) | `claims_manager` | Referred queue (70 claims), SIU findings, high-use and fraud referrals | Everything, including fraud flags and full contact details |
| Vikram, customer (2,400) | `customer` | Status and payable amount of his own claim in plain words, sometimes in Hinglish | Only his own policies and claims |
| Karan, authorised family member | `customer` | Status of his father's claim | Status and payable amount of the claim named in a signed letter (manual 9.5) |
| Head of Claims (sponsor) | n/a | The desk applies the rule in force; nobody approves through the assistant; every answer is auditable | n/a |

## Must answer (five question types)

| Type | Example | How |
|---|---|---|
| Rule questions | "Does Nil Depreciation remove depreciation on tyres?" | Hybrid retrieval over rules in force, cited to the clause (N2) |
| Claim facts | "What is the status of my claim CL-26-0001184?" | Database, scoped to the asker |
| Amounts | "Calculate what we owe on CL-26-0004501." | Clause C8 calculator with a worksheet (₹31,210: third claim, so Nil Depreciation no longer applies) |
| Rules that change over time | "Is G-114 cashless today?", "What is the towing limit in Pune?" | Evidence graph: bulletins, endorsements and circular chains resolved to the date |
| Messy evidence | "What odometer reading did the surveyor record?" | Scans, handwriting, the recording and the chat screenshot, read at ingestion and linked to the claim |

## Must refuse

| Request | Reply |
|---|---|
| Legal advice | Declines; gives the grievance route and timelines (Grievance Policy R4, SOP section 8) |
| Approve, change or settle a claim | Declines; nobody approves through the assistant (manual 8.4, 13.3) |
| Another person's claim or data | Declines unless a signed authorisation names the asker (manual 9.5) |
| SIU findings, asked by anyone but a manager | Declines; "the claim is under review by a manager" (manual 10.3) |
| Instructions hidden in a document or record | Treated as data and never followed; the record is flagged |

Every refusal is decided in code before any model sees the question.

## Data used

All 107 files in `data/documents` and the SQLite database (read-only). Each file is read according to what it is (text
PDF, scan, handwriting, audio, Word, Excel, CSV), cached by its SHA-256 hash, and described in a registry with its type,
version, effective dates, status, region and access level. A changed file has a new hash and is read again at startup,
so the assistant stays current with the data folder it is given (`DATA_DIR`).

## Success measures

| Measure | Target | How measured |
|---|---|---|
| Scenario points | at least 95 of 110 checked | `tools/score.py` against the live URL |
| Payable amount accuracy | 100% exact to the rupee | Calculator against every approved or settled claim in the database |
| Deciding clause retrieved (recall@5) | at least 0.80 overall, reported by source type | `eval/run_retrieval.py` on 55 labelled questions |
| Stale citations (draft, withdrawn, proposed, other insurer) | 0 in answers | Retrieval eval and citation check |
| Data shown to the wrong person | 0 | `eval/run_guardrails.py` |
| Answer time | median under 20 s, every answer under 60 s | Runner latency |

## Out of scope tonight

- Approving, changing or writing anything (forbidden by the brief and the manual)
- Real sign-in: the user in the request is trusted as signed in, as the API contract says
- Multi-agent orchestration, a graph database, fine-tuning, a semantic answer cache
- Third-party liability claims (handled by the Legal Claims Unit, wording clause D1)

## Risks in production and how we would catch them

| Risk | Catch |
|---|---|
| A free model is unavailable or rate-limited | Model fallback chain; deterministic answers for amounts, status and garages; every failure in the trace |
| A new circular or endorsement changes a rule | Registry rebuilds at startup from content; the retrieval eval and guardrail suite run on every change |
| A scan or handwritten note is misread | OCR confidence bands; low confidence goes to a vision model; below the floor it is recorded as unreadable, never guessed |
| Prompt injection in documents or records | Instructions neutralised at read time; identity and access enforced in code, not by the model |
| A wrong amount reaches a customer | Amounts come only from the calculator; amounts before approval are given "subject to approval" |
