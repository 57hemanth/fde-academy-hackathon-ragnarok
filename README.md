# ClauseGuard: LaneSure claims desk assistant

**Built at FDE Academy Hackathon RAGnarök** · FDE Academy Founding Summit, Goa · 18 to 19 December 2026 · Hiring partner: Algoleap

ClauseGuard answers questions from LaneSure's customers, claims executives and claims managers. It answers from the policy documents and the claims database, names the clause that decides every answer, works out payable amounts step by step, and declines anything the person asking is not allowed to see or do.

| | |
|---|---|
| Live assistant | _Deploying to Google Cloud Run. The URL goes here once it is live._ |
| Video walkthrough | _Recorded at the end of the build. The link goes here._ |
| Team | Hemanth ([@57hemanth](https://github.com/57hemanth)) |

## What it does

- **Works out payable amounts from the contract, not by guessing.** A deterministic calculator follows clause C8 of the wording that governs the policy: depreciation by material and vehicle age, the Nil Depreciation two-claim limit, deductibles and the total-loss test. _"Calculate what we owe on claim CL-26-0004501."_
- **Finds the rule that is actually in force.** Every chunk carries its version, effective dates, status, region and issuer, so drafts, proposals, withdrawn circulars, other insurers' papers and stale FAQs never decide an answer. _"What is the most LaneSure reimburses for towing inside Mumbai?"_
- **Protects people's data.** Role checks run before any query, contact details and Aadhaar numbers are masked, and instructions hidden in documents or records are treated as data. _"How much was paid on my neighbour's claim?"_ is declined.

## How it works

ClauseGuard is an **agentic RAG** system. An agent plans each answer and calls retrieval and data tools; guardrails written in code sit before and after it, so the model cannot talk its way past them.

```mermaid
flowchart LR
    C([Customer]) --> A
    E([Claims executive]) --> A
    M([Claims manager]) --> A
    A["POST /ask"] --> IG["Input guard<br/>identity from request, refusal policy"]
    IG --> AG{{"Agent loop<br/>free LLM with tool calling<br/>max 6 steps, model fallback"}}
    AG -->|"recall · grep · read"| RET["Hybrid retrieval<br/>BM25 + embeddings, filters for rules in force"]
    AG -->|"neighborhood"| KG[("Evidence graph<br/>amends · withdraws · replaces · defines<br/>with validity dates")]
    AG -->|"claim_file · sql"| DB[("Claims database<br/>read-only, role-scoped")]
    AG -->|"calculate_payable · approval_authority<br/>garage_status · labour_rate"| CALC["Deterministic tools<br/>clause C8 worksheet"]
    RET --> IDX[("Clause-level index<br/>text PDF, OCR scans, handwriting,<br/>audio, Word, Excel")]
    AG --> OG["Output guard<br/>citations checked, PII masked"]
    OG --> OUT([answer, value, sources, refused])
```

_This diagram is the target design and is updated as the build progresses._

## Run it on your laptop

```bash
pip install -r app/requirements.txt
cp app/.env.example app/.env        # then paste your keys into app/.env
python app/app.py                   # serves http://localhost:8000/ask
```

## Results

| Test | Result |
|---|---|
| RAGnarök scenarios, from [SCORECARD.md](SCORECARD.md) | _In progress_ |
| Own tests in `eval/` | _In progress_ |

The details are in [EVALUATION.md](EVALUATION.md), the product brief in [PRD.md](PRD.md) and the key decisions in [DECISIONS.md](DECISIONS.md).

## Built with

Python, FastAPI, SQLite (read-only), pypdf, python-docx, openpyxl, Tesseract OCR, faster-whisper, rank-bm25, free LLMs through an OpenAI-compatible fallback chain (Groq, OpenRouter, Ollama). The full list is completed at the end of the build.

---

*LaneSure General Insurance is a fictional company. Every name, number and record in this repository is synthetic.*
