# Decision log

Each decision names the options, the number that decided it, what we gave up, and what would change our mind.
Numbers come from commands in this repository: `python eval/run_retrieval.py --ablation`, `python eval/run_guardrails.py`
and `python tools/score.py`.

## Decision 1: Amounts are computed by code, never by the language model

- **Context:** 7 scenarios and most real desk questions are payable amounts. They depend on the wording version
  (policy start date), material and vehicle age, the Nil Depreciation two-claim limit, consumables, both deductibles and
  the total-loss test. A free model doing this arithmetic from retrieved text is wrong often enough to matter.
- **Options:** (a) LLM reads clauses and computes; (b) LLM writes code to compute; (c) a deterministic calculator that
  follows clause C8 and returns a worksheet, with the LLM only explaining it.
- **Chosen:** (c). The calculator reads every rate and deductible from the wording's own schedules, so nothing is typed
  in by hand. It agrees with the database's `payable_amount` on **815 of 815** approved and settled claims, and on all 7
  scenario amounts.
- **Trade-off:** a new kind of calculation (for example towing) needs code, not just a prompt.
- **Revisit when:** a wording introduces a rule the schedules cannot express; then add it to the calculator with a test.

## Decision 2: Decide whether a document may answer before ranking it (status and version as metadata)

- **Context:** the data room mixes rules in force with drafts, an archive "master copy", proposed endorsements, withdrawn
  and lapsed circulars, a tracked-change SOP, a future rate card, another insurer's papers and a stale FAQ. Ranking cannot
  tell a withdrawn rule from a current one; they use the same words.
- **Options:** (a) rank everything and ask the model to judge; (b) post-filter the top results; (c) derive each
  document's status, version, dates, region and access from its content and filter inside the search.
- **Chosen:** (c). Each status rule cites the manual clause behind it (2.3 to 2.9, 16.4, Annexure C). Measured on 55
  labelled questions: stale citations in the top 5 fell from **35 to 2**, and recall@5 rose from 0.923 to **0.962**.
- **Trade-off:** a wrongly classified document is invisible to search. We list every document's status at `/documents`
  and in `docs/ingestion_report.md` so a mistake is visible.
- **Revisit when:** documents arrive without the headings and dates the rules read; then add a reviewed metadata file.

## Decision 3: Hybrid retrieval with an evidence graph, not vectors alone or a graph database

- **Context:** questions mix exact identifiers (G-114, C4A, E-07, LS/CL/2026/41), paraphrase ("RC book", "hauled on a
  flatbed"), Hinglish, and rules that are changed elsewhere (section 7.3 is amended by endorsement E-07 in Annexure C).
- **Options:** (a) BM25 only; (b) embeddings only; (c) BM25 + embeddings fused by reciprocal rank (k = 60) + an exact-ID
  list; (d) plus one hop along a dated graph of amends / withdraws / replaces / refers-to / defines edges; (e) a graph
  database with LLM-extracted entities (Neo4j, mem0, Graphiti).
- **Chosen:** (d). Recall@5 on our golden set: BM25 0.865, + embeddings 0.923, + filters 0.962, + graph hop **0.981**.
  Edges come from regular expressions over the documents, so every edge names the clause it came from and the graph is
  the same on every run.
- **Rejected (e):** LLM extraction can invent or merge edges, loses the clause address, adds a service and quota.
- **Trade-off:** recall@1 is 0.54: the right clause is usually in the top 5 but not first. A reranker is the next step.
- **Revisit when:** the corpus outgrows what patterns can cover; then extract edges with a model and review them.

## Decision 4: A LangGraph supervisor with parallel specialists, wrapped in guards written in code

- **Context:** questions range from a single lookup to chains that need a claim file, a rule and a calculation together
  (claim, then governing wording, then circular, then approver). The judges ask unseen questions, so one route per
  scenario will not survive, and the design has to grow with new question types.
- **Options:** (a) a fixed router with templates; (b) one agent loop over every skill; (c) a LangGraph state graph:
  input guard, a supervisor that plans which specialists to run (documents, claim file, calculations) and rewrites the
  search query, specialists that run in parallel over their own subset of 14 skills, and a synthesiser; output guard
  after the graph.
- **Chosen:** (c). Identity is built by the server from the request and never taken from the model; a customer's
  specialists never see manager-only skills; refusals happen in the input-guard node before any model call; sources are
  accepted only if a skill returned them; every figure in the answer is checked against the tool results. With a single
  specialist the synthesiser is skipped, so simple questions cost no extra call. **15 of 15** guardrail tests pass, each
  failing when its control is removed.
- **Rejected (b) as the main runtime:** it worked (85 of 110 on its first full run) but every question carried every
  skill's schema, and multi-part questions had no place to split the work.
- **Trade-off:** 15 to 40 s per answer on free models (a supervisor call, then each specialist's loop).
- **Revisit when:** latency matters more than breadth for a question type; then give it a direct edge in the graph.

## Decision 4b: Production practices added to the agent, each behind a flag

| Practice | What it does | Flag |
|---|---|---|
| Fetch first | The documents specialist's first search runs before its first model call (one call fewer, predictable retrieval) | `FETCH_FIRST=1` |
| Query rewrite | The supervisor turns the question into the documents' own terms (Hinglish to English, IDs kept) | `QUERY_REWRITE=1` |
| Think tool | The model records what it has and what is missing; free and outside the step budget | `THINK=1` |
| LLM rerank | One call grades retrieved chunks 0-3; re-ordered, 0s dropped, at least 3 kept; falls back to search order | `LLM_RERANK=0` (see EVALUATION) |
| Numeric grounding | Every amount, rate, date and number in the answer must appear in the tool results; misses are named and flagged | always on |
| Judge | `GET /trace/{id}?judge=1`: a model of a different family scores support for the answer; stored in the trace | on demand |

## Decision 5: Free models only, across providers, with a deterministic floor

- **Context:** the rules allow free tiers only; free models were rate-limited or down several times tonight.
- **Options:** (a) one provider; (b) a paid fallback; (c) a chain of free models across providers plus answers that need
  no model.
- **Chosen:** (c). OpenRouter `:free` models and Groq's free plan, tried in order per step; any other model ID is refused
  by the code. If every model fails, status, amounts, approvers, intimation and garage questions are still answered by
  the skills directly, and the trace records the fallback.
- **Trade-off:** answer quality varies with the model that answers.

## Decision 6: Read each file by what it is, and never guess an unreadable one

- **Context:** scans, a handwritten note, a photographed chat, a recording, a damaged PDF, a protected PDF, formulas
  saved without values, tracked changes and a planted wrong text layer under a scanned circular.
- **Chosen:** detect the file type from its bytes; OCR with confidence bands (trust at 90 or more, vision model between
  40 and 90, unreadable below 40); OCR images inside PDFs and let a confident image reading win over a disagreeing text
  layer (circular 44: the layer says ₹1,60,000, the scan says ₹1,00,000); read Word XML without tracked insertions;
  evaluate formulas with a safe evaluator; cache every reading by SHA-256. The illegible fax (OCR confidence 24) is
  recorded as unreadable and the assistant says so (manual 2.8).
- **Trade-off:** handwriting depends on a vision model; when the free ones are down the note is read by OCR only.
