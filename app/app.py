"""Compass: the LaneSure claims-desk assistant. One endpoint, POST /ask (contract in hackathon/API.md).

Run from the repository folder:
       pip install -r app/requirements.txt
       cp app/.env.example app/.env        then paste a free OpenRouter key into app/.env
       python app/app.py                   serves http://localhost:8000 (console) and /ask, /docs
Test:  python tools/runner.py --url http://127.0.0.1:8000/ask --questions scenarios/questions.jsonl --out answers.jsonl
       python tools/score.py --scorecard SCORECARD.md

At startup it reads the data room (cached by file hash), builds the registry, chunks, knowledge layer and hybrid
index, then answers through the agent in app/agent.py.
"""
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))  # so `app` is the package, also when this file is run as a script

from fastapi import FastAPI, HTTPException  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

from app.core.corpus import Corpus, load_env  # noqa: E402
from app.retrieval import Retriever  # noqa: E402
from app import db as dbm  # noqa: E402
from app.agent import Agent  # noqa: E402

load_env()
t0 = time.time()
CORPUS = Corpus()
RETRIEVER = Retriever(CORPUS)
MODELS = [m.split("|") for m in os.environ.get("LLM_CHAIN", "").split(",") if m.count("|") == 2]
AGENT = Agent(CORPUS, RETRIEVER, dbm.connect, MODELS)
print(f"ready: {len(CORPUS.docs)} documents, {len(CORPUS.chunks)} chunks, {len(CORPUS.kb.edges)} graph edges, "
      f"dense={'on' if RETRIEVER.vectors is not None else 'off'}, models={[m[1] for m in AGENT.models]}, "
      f"zero-chunk documents={CORPUS.zero_chunk}, {time.time() - t0:.1f}s", flush=True)

app = FastAPI(title="Compass", description="LaneSure claims-desk assistant: answers from the clause that decides it.")


class User(BaseModel):
    id: str
    role: str


class Ask(BaseModel):
    question: str = Field(..., max_length=2000)
    user: User
    conversation_id: str | None = None
    debug: bool = False


@app.post("/ask")
def ask(req: Ask):
    return AGENT.ask(req.question, req.user.id, req.user.role, req.conversation_id)


@app.get("/trace/{trace_id}")
def trace(trace_id: str, judge: bool = False):
    """The full trace of one answer. With ?judge=1, a model from a different family scores whether the answer is
    supported by the evidence the tools returned, and the score is stored in the trace."""
    t = AGENT.traces.get(trace_id)
    if not t:
        raise HTTPException(404, "trace not found")
    if judge and "judge" not in t:
        from app.agent import extras
        t["judge"] = extras.judge(AGENT.models, t["question"], t.get("answer", ""), t.get("evidence_text", ""),
                                  (t.get("models_used") or [None])[-1])
    return t


@app.get("/health")
def health():
    from app.core import breaker
    return {"ok": True, "documents": len(CORPUS.docs), "chunks": len(CORPUS.chunks), "providers_resting": breaker.status(),
            "unreadable": [d.file for d in CORPUS.docs if d.status == "unreadable"]}


@app.get("/documents")
def documents():
    """The document registry: how each file was read and whether it can decide an answer."""
    return JSONResponse([d.public() | {"chunks": sum(1 for c in CORPUS.chunks if c.doc_id == d.doc_id)} for d in CORPUS.docs])


# The web console (a static Next.js export in app/static) is served at the site root, after the API routes.
app.mount("/", StaticFiles(directory=ROOT / "app" / "static", html=True), name="console")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
