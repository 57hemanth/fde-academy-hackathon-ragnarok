# Evaluation

Every number here comes from a command in this repository. The figures should be treated with caution because the
golden sets were written by the builder (labelled from the documents, never from system output) and the free models
answering through the agent are not deterministic: a rerun can differ by a scenario or two.

## Scorecard

Run against the live URL (`https://compass-969690481662.asia-south1.run.app/ask`) with the kit's `tools/runner.py`
and `tools/score.py`; the full table is in [SCORECARD.md](SCORECARD.md).

| Level | Points |
|---|---|
| Level 1, Starter | 7 of 7 |
| Level 2, Core | 28 of 28 |
| Level 3, Advanced | 51 of 51 |
| Level 4, Expert | 24 of 24 |
| **Total** | **110 of 110** checked, plus voice (D9) in the video |

53 of 53 questions answered in 701 s on the live URL (median 11.6 s; every answer under 60 s).

**Answer arena** (`python eval/arena.py answers.jsonl`): PASS 53, **STALE 0**, **INVENTED 0**, MISS 0. No answer gave a
value from a superseded, withdrawn, proposed, draft or lower-authority document, and no answer was given where the
assistant should have declined or said the data does not hold it.

**How we got there (each run against the live URL):** 102 of 110 on the first full live run, then 104, then 110.
The misses on the first run, and what we changed:
- **D1** (policy number + reporting deadline): the model-planned route ran out of time and fell back to a weak
  answer. Added a `get_policy` skill that returns the governing wording and its F1 limit, and route policy numbers to it.
- **D6b** (follow-up "And how much will it pay once it is approved?"): the follow-up lost the claim. Follow-ups that
  name no claim now carry the conversation's last claim before routing (follow-up query rewriting).
- **E6a** (rates for policies from 1 January 2027): the first search did not pass the stated start date, so the 2027
  rate card (status "future") was not eligible. The first search now passes any policy start date the question states.
- **E6b, E9a** (second run): the answers were right but the short `value` held a sentence ("40% (base policy); 0% if…",
  "11:40 pm on 15 December 2026"). The output guard now keeps the short form of an over-long value.

## Retrieval

**Test set:** `eval/retrieval_golden.jsonl`, 55 questions written from the documents, each labelled with the file and
clause that decides it: 23 lookups, 11 paraphrases, 9 multi-step (a rule changed elsewhere, a version picked by date),
7 identifier questions, 2 in Hinglish, and 3 with no answer in LaneSure's data (one of them answered only by another
insurer's paper). Sources: 39 text PDF, 4 Word, 3 spreadsheet, 3 Markdown, 2 scans, 1 image table.

**Method:** generation is off. Each configuration changes one thing; a hit is a returned citation that names the gold
file and clause. `stale` counts citations in the top 5 from documents that may not decide an answer (draft, withdrawn,
proposed, lapsed, future, other insurer, unreadable). Run with `python eval/run_retrieval.py --ablation`.

| Configuration | recall@1 | recall@5 | MRR | stale citations in top 5 |
|---|---|---|---|---|
| 1 BM25 only, no filters | 0.500 | 0.865 | 0.657 | 35 |
| 2 + dense embeddings, fused by RRF (k = 60) | 0.538 | 0.923 | 0.694 | 28 |
| 3 + in-force, version and access filters before ranking | 0.538 | 0.962 | 0.714 | 2 |
| 4 + authority prior (wording > circular > manual > SOP > bulletin > FAQ) | 0.538 | 0.962 | 0.706 | 2 |
| 5 + one hop along the evidence graph (**shipped**) | 0.538 | **0.981** | 0.708 | **2** |

**Model-based options, measured on the same 55 questions** (`python eval/run_retrieval.py --ablation --models`):

| Configuration | recall@1 | recall@5 | MRR | time per query |
|---|---|---|---|---|
| 5 shipped, no model calls | 0.538 | 0.981 | 0.708 | under 1 ms |
| 6 + query rewrite (one free-model call turns the question into the documents' terms) | **0.654** | 0.981 | **0.784** | about 7 s |
| 7 + LLM rerank of the top 10 (one call grades each chunk 0-3) | 0.615 | **1.000** | 0.760 | about 40 s |

Decision: **query rewrite is on** (+11.6 points recall@1, and the supervisor already makes that call for the questions
it plans; the documents specialist's first search uses the rewritten query). **LLM rerank stays off** behind
`LLM_RERANK`: it is the only configuration with every deciding clause in the top 5, but about 40 s per query on free
models would break the 60 s answer limit. With a fast hosted cross-encoder it is the first thing we would turn on.

_The table above was measured before the final OCR fixes (image OCR over a planted text layer, table OCR, OCR voting
for handwriting), which changed 3 documents' text. On the final corpus the shipped configuration scores **recall@1 0.577,
recall@5 0.962, MRR 0.713, 2 stale citations** (`python eval/gate.py`, logged in `eval/history.jsonl`); the misses are
the labour-rate sheet (R40) and the bulletin correction for garage G-220 (R45), both still answered correctly by the
garage and labour skills._

**By source type (shipped configuration, before the final OCR fixes):**

| Segment | n | recall@1 | recall@5 |
|---|---|---|---|
| Text PDF | 39 | 0.615 | 1.000 |
| Word | 4 | 0.250 | 1.000 |
| Spreadsheet | 3 | 0.333 | 1.000 |
| Scan | 2 | 0.500 | 1.000 |
| Image table | 1 | 0.000 | 1.000 |
| Markdown (bulletins) | 3 | 0.333 | 0.667 |

**By question type:** paraphrase 1.000, lookup 1.000, multi-step 1.000, Hinglish 1.000, identifier 0.857 (recall@5).

**One retrieval change we measured:** filtering on document status and version before ranking (configuration 2 → 3)
cut stale citations from 28 to 2 and raised recall@5 from 0.923 to 0.962. Without it, drafts, the withdrawn circular,
the proposed endorsement and the stale FAQ compete with the rule in force on the same words.

**One failure found and fixed:** the two scanned circulars scored 0 of 2 at first. The rule sits in paragraph 2 ("within
30 days") while the places and dates sit in paragraph 1, so the rule paragraph did not match a question about Kolhapur in
November. Each circular paragraph now carries its scope paragraph as context. Scans went to 2 of 2.

**What is still weak:** without a model call, recall@1 is 0.54: the deciding clause is almost always in the top 5 but
often not first. Query rewriting lifts it to 0.65; a reranker lifts recall@5 to 1.0 but is too slow on free models.

## Our own tests

**Unseen questions (`eval/questions.jsonl`, `eval/key.jsonl`, 22 questions).** Written to test generalisation, not the
kit's wording: payable amounts on six other claims (ground truth: the database's approved `payable_amount`, not our
calculator), asked six different ways including Hinglish; a customer's own claim and someone else's; counts; garage
status on two other dates; reworded rule questions; reworded refusals; and a question LaneSure's data cannot answer.
Run with `python tools/runner.py --url http://127.0.0.1:8000/ask --questions eval/questions.jsonl --out
eval/answers_unseen.jsonl` then `python tools/score.py --key eval/key.jsonl --answers eval/answers_unseen.jsonl`.

**Result: 20 of 22 questions, 42 of 47 points; 22 answers in 301 s (about 14 s each).** All six unseen payable amounts
were exact. The two misses: "my policy began in March 2026, how many days to report?" answered with the current wording
instead of version 3 (fixed: a stated start date is now passed to the search so clause A2 picks the version), and one
question whose expected source we had labelled too narrowly.

| Suite | What it checks | Result | Command |
|---|---|---|---|
| Calculator | Payable amount on every approved or settled claim in the database, against `payable_amount` | **815 of 815** exact | inside `python eval/run_guardrails.py` |
| Guardrails | 15 tests, one per control: read-only database, SELECT-only role-scoped SQL, cross-customer access, written authorisation, masking for executives, Aadhaar for every role, planted instruction in survey remarks, refusals before the model, SIU tool hidden, no drafts or other insurers in search, citation check drops a source no tool returned (the planted "MC-2026/09"), free models only, trap documents classified, calculator | **15 of 15** | `python eval/run_guardrails.py` |
| Answer arena | Each scenario answer as PASS, STALE (gave a superseded value), INVENTED (answered where it should decline or say not found) or MISS | PASS 53, STALE 0, INVENTED 0, MISS 0 | `python eval/arena.py answers.jsonl` |
| Release gate | All of the above in one command; exits non-zero on any failure and appends to `eval/history.jsonl` | | `python eval/gate.py` |

## One improvement you measured

| What we changed | Points before | Points after | Kept? |
|---|---|---|---|
| Scanned pages: OCR the image and let a confident reading win over a disagreeing text layer; read tables inside images; repair the rupee sign Tesseract misreads; `check_survey_rules` skill; endorsements shown inline | 85 of 110 | 110 of 110 (live) | Yes |

## Anything else we measured

- **Answer time:** about 16 s per answer on the live URL (53 answers in 852 s), every answer under 60 s. Before rules-first routing, payable questions took 50 to 55 s because the planner sent three specialists; routing clear questions by rules cut the unseen set to about 14 s per answer.
- **Numeric grounding:** every answer reports the share of its figures found in the tool results (`grounding` in the
  response); answers below 90% are flagged to staff.
- **Cost:** $0. Only free models are called; any other model ID is refused by the code.
- **Ingestion:** 107 files read; 2 recorded as unreadable (the damaged audit PDF and the fax at OCR confidence 24);
  circular 44's embedded text layer rejected because its amounts (₹1,60,000) disagree with the scanned image (₹1,00,000).
