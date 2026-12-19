<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/compass-logo-dark.svg">
    <img src="docs/brand/compass-logo.svg" alt="Compass" width="300">
  </picture>
</p>

# Compass: LaneSure claims desk assistant

**Built at FDE Academy Hackathon RAGnarök** · FDE Academy Founding Summit, Goa · 18 to 19 December 2026 · Hiring partner: Algoleap

Compass answers LaneSure's customers, claims executives and claims managers from the policy documents and the claims
database. It applies the rule that is in force for the policy on the right date, works out payable amounts exactly,
names the clause that decides each answer, and declines what the person asking may not see or do.

| | |
|---|---|
| Live assistant | https://compass-969690481662.asia-south1.run.app/ask · product site https://compass-969690481662.asia-south1.run.app · claims desk https://compass-969690481662.asia-south1.run.app/app/ · API docs https://compass-969690481662.asia-south1.run.app/docs |
| Video walkthrough | _Link added after recording_ |
| Team | Hemanth ([@57hemanth](https://github.com/57hemanth)) |

## What it does

- **Works out payable amounts from the contract, not by guessing.** The clause C8 calculator reads rates and deductibles
  from the governing wording's own schedules and agrees with the database on **815 of 815** approved and settled claims.
  _"Calculate what we owe on claim CL-26-0004501."_ → ₹31,210, because it is the third claim of the policy year and Nil
  Depreciation covers only two (add-on clause N3).
- **Finds the rule that is actually in force.** Every document's version, dates, status, region and access are derived
  from its content; drafts, proposals, withdrawn and lapsed circulars and other insurers' papers are filtered out before
  ranking, and a dated evidence graph follows endorsements and circular chains. _"What is the most LaneSure reimburses for
  towing after a collision near Pune?"_ → ₹2,500: Pune is not a Metro City (manual 1.14) and endorsement E-07 revised 7.3.
- **Protects people's data, in code.** Identity comes from the request, refusals happen before any model call, customers
  reach only their own claims (or one a signed letter authorises them for), and contact details and Aadhaar numbers are
  masked by role. _"How much was paid on my neighbour's claim?"_ is declined.

## How it works

```mermaid
flowchart LR
    U([Customer · Executive · Manager]) --> A["POST /ask"]
    A --> IG["Input guard<br/>identity from request · refusals before any model"]
    IG --> SUP{{"Supervisor<br/>plans specialists · rewrites the search query"}}
    SUP --> S1["Documents specialist"]
    SUP --> S2["Claim-file specialist"]
    SUP --> S3["Calculations specialist"]
    S1 & S2 & S3 --> SYN["Synthesiser"]
    SYN --> OG["Output guard<br/>citations from tools only · PII masked · numeric grounding"]
    OG --> OUT([answer · value · sources · refused])
    S1 -.-> RET["Hybrid retrieval<br/>BM25 + embeddings + exact IDs · RRF<br/>in-force filters · evidence-graph hop"]
    S2 -.-> DB[("Claims DB<br/>read-only · role-scoped views")]
    S3 -.-> CALC["Clause C8 calculator"]
    RET -.-> IDX[("Clause-level index<br/>text PDFs · OCR scans · handwriting<br/>audio · Word · Excel · CSV")]
```

The agent is a LangGraph state graph (`app/agent/graph.py`). Specialists run in parallel, each a bounded tool loop over
its own subset of 14 skills; the documents specialist's first search runs before its first model call. Every answer
writes a trace (`GET /trace/{id}`, and `?judge=1` adds a grounding score from a model of a different family).

**Ingestion** (`app/ingest/`): the file type is detected from its bytes. Text PDFs are read from the text layer; scans by
Tesseract with confidence bands (≥ 90 trusted, 40 to 90 sent to a vision model, < 40 recorded as unreadable and never
guessed); images inside PDFs are OCR'd too, and a confident image reading wins over a disagreeing text layer; Word is read
from its XML without tracked insertions; spreadsheet formulas are evaluated by a safe evaluator, hidden sheets noted;
CSVs are decoded in their own encoding; credentials are removed. Every reading is cached by SHA-256. The registry and
health of every file is at `/documents/` (and `docs/ingestion_report.md`).

## Repository

```
app/
  app.py              entry point: python app/app.py
  core/               startup: reads the data room and builds every layer once
  ingest/             extract (per file type) · formula · registry (metadata, status) · chunk (clause-level) · run
  knowledge/          fact tables + dated evidence graph (amends, withdraws, replaces, refers_to, uses_term)
  retrieval/          hybrid search: BM25 + hosted embeddings + exact IDs, RRF k=60, filters, graph hop
  calc/               clause C8 payable calculator
  db/                 read-only SQLite, role-scoped views, SELECT-only
  agent/              LangGraph graph · runtime (guards, specialist loop, traces, fallback) · extras
  skills/<name>/      SKILL.md + skill.py for each of 14 skills
  static/             the web console (Next.js export)
  cache/              extraction and embedding caches
eval/                 retrieval golden set + ablation · guardrail suite · arena scoring · release gate
web/                  Next.js source for the console
docs/                 ingestion report
```

## Run it on your laptop

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r app/requirements.txt
cp app/.env.example app/.env        # paste a free OpenRouter key (and optionally a free Groq key)
python app/app.py                   # console at http://localhost:8000, API at http://localhost:8000/ask
```

Check every scenario and the release gate:

```bash
python tools/runner.py --url http://127.0.0.1:8000/ask --questions scenarios/questions.jsonl --out answers.jsonl
python tools/score.py --scorecard SCORECARD.md
python eval/gate.py                 # guardrails + calculator + retrieval + answer arena; exits non-zero on any failure
```

On a python.org build of Python for macOS, `runner.py` may fail with `CERTIFICATE_VERIFY_FAILED` against an https URL;
run `export SSL_CERT_FILE=$(python -m certifi)` first.

Tesseract is needed only for files that are not already in `app/cache/` (`brew install tesseract` or
`apt-get install tesseract-ocr`; the Dockerfile installs it).

## Results

| Test | Result |
|---|---|
| RAGnarök scenarios, from [SCORECARD.md](SCORECARD.md), run against the live URL | **110 of 110** checked (every level complete), plus voice (D9) in the video; median answer 11.6 s |
| Retrieval recall@5 on 55 labelled questions | 0.981 (BM25 alone 0.865); stale citations in top 5: 2 (unfiltered: 35) |
| Calculator against every approved or settled claim | 815 of 815 exact |
| Guardrail suite (`python eval/run_guardrails.py`) | 15 of 15 |
| Unseen questions (`eval/questions.jsonl`, other claims, reworded) | 20 of 22 (42 of 47 points); all 6 unseen payable amounts exact |
| Answer arena (PASS / STALE / INVENTED / MISS) | 53 / 0 / 0 / 0 |
| Release gate | `python eval/gate.py`: PASSED |

The details are in [EVALUATION.md](EVALUATION.md), the product brief in [PRD.md](PRD.md) and the key decisions in [DECISIONS.md](DECISIONS.md).

## Built with

Python, FastAPI, LangGraph, SQLite (read-only), pypdf, pypdfium2, Tesseract (pytesseract), python-docx (Word XML),
openpyxl, rank-bm25, NumPy; Next.js and Tailwind for the console; free models only via OpenRouter (NVIDIA Nemotron 3
Ultra and Super, Google Gemma 4, NVIDIA Nemotron embeddings) and Groq's free plan (gpt-oss); faster-whisper for the
one recording (transcript cached); Google Cloud Run. AI coding tool: Claude Code, used as a pair programmer; every change
was reviewed and tested.

---

*LaneSure General Insurance is a fictional company. Every name, number and record in this repository is synthetic.*
