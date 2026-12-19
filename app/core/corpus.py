"""Build the in-memory corpus once at startup: extracted files -> registry -> chunks -> knowledge (facts + graph)."""
from __future__ import annotations

import os
from pathlib import Path

from app.ingest.extract import extract
from app.ingest.registry import build as build_registry
from app.ingest.chunk import chunk_doc
from app.knowledge import Knowledge

ROOT = Path(__file__).resolve().parents[2]


def load_env() -> None:
    """Read app/.env if present. Variables already set in the environment win (the hidden test sets DATA_DIR)."""
    env = Path(__file__).resolve().parents[1] / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            k, eq, v = line.strip().partition("=")
            if eq and not k.startswith("#") and v.strip():
                os.environ.setdefault(k.strip(), v.strip())


load_env()


def data_dir() -> Path:
    return Path(os.environ.get("DATA_DIR", ROOT / "data")).resolve()


class Corpus:
    def __init__(self):
        docs_root = data_dir() / "documents"
        files = sorted(p for p in docs_root.rglob("*") if p.is_file() and not p.name.startswith("."))
        self.extracted = [extract(p, docs_root) for p in files]
        self.docs = build_registry(self.extracted)
        self.chunks = [c for d in self.docs for c in chunk_doc(d)]
        self.kb = Knowledge(self.docs, self.chunks)
        self.doc_by_id = {d.doc_id: d for d in self.docs}
        self.chunk_by_id = {c.chunk_id: c for c in self.chunks}
        self.zero_chunk = [d.file for d in self.docs if not any(c.doc_id == d.doc_id for c in self.chunks)]
