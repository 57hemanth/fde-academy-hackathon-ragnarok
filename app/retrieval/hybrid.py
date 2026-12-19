"""Hybrid retrieval over clause-level chunks.

Pipeline for one query:
 1. Pre-filter (inside the search, before ranking): documents the role may see; documents whose status lets them
    decide an answer; the governing wording version when one is known.
 2. BM25 (identifier-preserving tokens + a small synonym map) and dense embeddings (bge-small, ONNX on CPU),
    top 50 each.
 3. Reciprocal rank fusion, k = 60.
 4. One hop along the evidence graph from the best hits: endorsements that amend a section, circulars that withdraw
    or replace a rule, definitions a clause uses, sections a clause refers to. Each added chunk says which edge
    brought it in.
 5. Top k with citation, status and effective date.
Every stage is recorded in a trace so an answer can be explained.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
from collections import defaultdict
from pathlib import Path

import numpy as np
from rank_bm25 import BM25Okapi

from app.core.corpus import Corpus

CACHE = Path(__file__).resolve().parents[1] / "cache" / "embeddings"
# Dense embeddings come from a free hosted model (no model runs locally). Only ':free' model IDs are accepted, so the
# account's credit is never spent. If the API is unavailable, search runs on BM25 + filters + graph and says so.
EMBED_MODEL = os.environ.get("EMBED_MODEL", "nvidia/nemotron-3.5-embed-1b:free")
EMBED_URL = os.environ.get("EMBED_URL", "https://openrouter.ai/api/v1")
RRF_K = 60

# Statuses that may decide an answer. Others are reachable only when history is asked for, and are always labelled.
DECIDING = {"in_force", "reference"}
ROLE_ACL = {"customer": {"all"}, "claims_executive": {"all", "staff", "claim"}, "claims_manager": {"all", "staff", "claim", "manager"}}
# Authority prior (manual 2.1, 2.9): the governing wording and add-on wording first, then circulars, manual, SOP;
# records and bulletins report facts but rarely decide a rule. Applied as a multiplier on the fused score.
PRIOR = {"approval_emails": 0.55, "call_transcripts": 0.6, "it_service_export": 0.4, "office_notice": 0.3,
         "wording": 1.0, "addon_wording": 1.0, "rate_card": 0.95, "circular": 0.95, "manual": 0.95, "sop": 0.9,
         "grievance_policy": 0.9, "surveyor_guidelines": 0.9, "rate_tables": 0.85, "labour_rate_card": 0.9,
         "regional_memo": 0.85, "bulletin": 0.7, "faq": 0.6, "brochure": 0.5}

SYNONYMS = {
    "nil dep": "nil depreciation zero depreciation zd", "zero dep": "nil depreciation zero depreciation zd",
    "zd": "nil depreciation", "rc": "registration certificate", "rc book": "registration certificate",
    "tow": "towing", "towed": "towing", "flatbed": "towing flatbed carrier", "hauled": "towing",
    "intimate": "intimation", "intimated": "intimation", "report": "intimate intimation", "reported": "intimation",
    "katega": "deduct depreciation", "kitna": "how much", "tyre": "tyres tubes", "spoiler": "rear spoiler fibreglass",
    "photos": "photographs photo assessment", "photo": "photograph photo assessment",
    "ncb": "no claim bonus", "complaint": "grievance complaint", "approve": "approval authority approves",
    "cashless": "cashless network garage", "hospitalisation": "hospital hospitalisation",
    "odometer": "odometer high use", "night": "night-time loss", "consumables": "consumables add-on c4a",
}
TOKEN = re.compile(r"[a-z]+/[a-z]+/\d{4}/\d+|[a-z]{1,3}-\d{2,}(?:-\d+)?|\d+(?:\.\d+)+|[a-z]\d{1,2}[a-z]?\b|[a-z0-9₹]+")
STOP = set("the a an of to in on for and or is are was be by with as at it its this that what which how does do can my me i "
           "we our you your from under after before into "
           # Hinglish function words, so the content words decide the match
           "mera mere meri mein me pe par ka ki ke ko hai hain tha agar kya kab kaise kitna kitni toh bhi aur ya se".split())
ID = re.compile(r"\b(?:G-\d{3}|CL-26-\d{7}|E-\d{2}|LS/CL/\d{4}/\d+|[A-Z]{1,2}\d{1,2}[A-Z]?|\d{1,2}\.\d{1,2})\b")


def tokens(text: str) -> list[str]:
    t = text.lower().replace("’", "'")
    for k, v in SYNONYMS.items():
        if re.search(rf"\b{re.escape(k)}\b", t):
            t += " " + v
    return [w for w in TOKEN.findall(t) if w not in STOP]


class Retriever:
    def __init__(self, corpus: Corpus, dense: bool = True):
        self.c = corpus
        self.chunks = corpus.chunks
        self.docs = corpus.doc_by_id
        self.bm25 = BM25Okapi([tokens(f"{ch.header}\n{ch.text}") for ch in self.chunks])
        self.vectors = self._embed_all() if dense else None
        self.neighbors = defaultdict(list)
        for e in corpus.kb.edges:
            self.neighbors[e["src"]].append(e)
            if e["type"] in ("amends", "withdraws", "replaces"):   # also reachable from the rule that is changed
                self.neighbors[e["dst"]].append({**e, "src": e["dst"], "dst": e["src"], "reverse": True})

    # ------------------------------------------------------------ dense
    # Embedding providers, tried in order. Each has its OWN pre-built index (a query must be embedded by the same model
    # as the chunks), cached on disk by model and corpus. At query time the first provider that is available and has an
    # index is used; if none is, search runs on keywords + filters + the evidence graph.
    @staticmethod
    def _providers() -> list[tuple[str, str, str]]:
        chain = os.environ.get("EMBED_CHAIN") or (
            f"{EMBED_URL}|{EMBED_MODEL}|OPENROUTER_API_KEY,"
            "https://generativelanguage.googleapis.com/v1beta/openai/|gemini-embedding-001|GEMINI_API_KEY")
        out = []
        for item in chain.split(","):
            if item.count("|") == 2:
                url, model, key_env = item.split("|")
                free = model.endswith(":free") or "generativelanguage.googleapis.com" in url
                if free and os.environ.get(key_env):
                    out.append((url, model, key_env))
        return out

    def _embed(self, texts: list[str], provider=None) -> np.ndarray:
        url, model, key_env = provider or self._providers()[0]
        from openai import OpenAI
        client = OpenAI(base_url=url, api_key=os.environ.get(key_env, ""), timeout=60, max_retries=0)
        out = []
        for i in range(0, len(texts), 64):
            for attempt in range(3):
                try:
                    r = client.embeddings.create(model=model, input=texts[i:i + 64])
                    out += [d.embedding for d in sorted(r.data, key=lambda d: d.index or 0)]  # some providers omit index 0
                    break
                except Exception:
                    if attempt == 2:
                        raise
                    import time
                    time.sleep(3 * (attempt + 1))
        v = np.array(out, dtype=np.float32)
        return v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-9)

    def _embed_all(self) -> np.ndarray | None:
        """Build or load one index per available embedding provider. Returns the first one (for callers that only
        need to know dense search exists)."""
        texts = [f"{ch.header}\n{ch.text}"[:2000] for ch in self.chunks]
        self.indexes = {}
        for prov in self._providers():
            url, model, _ = prov
            key = hashlib.sha256((model + "\x00".join(texts)).encode()).hexdigest()[:16]
            f = CACHE / f"{key}.npy"
            if f.exists():
                self.indexes[prov] = np.load(f)
                continue
            try:
                vecs = self._embed(texts, prov)
            except Exception as e:  # a provider without an index is simply skipped at query time
                print(f"dense index for {model} unavailable: {type(e).__name__}")
                continue
            CACHE.mkdir(parents=True, exist_ok=True)
            np.save(f, vecs)
            self.indexes[prov] = vecs
        return next(iter(self.indexes.values()), None)

    def _dense_scores(self, query: str) -> np.ndarray | None:
        if not getattr(self, "indexes", None):
            return None
        if not hasattr(self, "_qcache"):
            self._qcache = {}
        from app.core import breaker
        from openai import OpenAI
        for prov, vecs in self.indexes.items():
            url, model, key_env = prov
            ck = (model, query)
            if ck not in self._qcache:
                if not breaker.available(url, model):
                    continue                       # provider resting: try the next one
                try:
                    client = OpenAI(base_url=url, api_key=os.environ.get(key_env, ""), timeout=6, max_retries=0)
                    v = np.array(client.embeddings.create(model=model, input=[query]).data[0].embedding, dtype=np.float32)
                    self._qcache[ck] = v / (np.linalg.norm(v) + 1e-9)
                except Exception as e:
                    breaker.record_failure(url, model, e)
                    continue
            self.last_embed_model = model
            return vecs @ self._qcache[ck]
        return None                                # no provider: keyword search + filters + graph only

    # ------------------------------------------------------------ filters
    def allowed(self, i: int, role: str, version: str | None, history: bool, owned: set | None = None) -> tuple[bool, str]:
        ch = self.chunks[i]
        d = self.docs[ch.doc_id]
        if d.acl == "claim" and role == "customer":
            if not owned or not (set(d.claim_nos) & owned):
                return False, "another customer's papers"
        elif d.acl not in ROLE_ACL.get(role, {"all"}):
            return False, f"restricted ({d.acl})"
        if d.status not in DECIDING and not history:
            return False, d.status
        if d.status in ("unreadable", "draft", "other_insurer") and not history:
            return False, d.status
        if version and d.doc_type == "wording" and d.version != version:
            return False, f"wording {d.version} does not govern this policy"
        if ch.instruction_like and d.doc_type not in ("manual", "wording", "sop", "circular"):
            return True, "contains text aimed at an AI assistant (treated as data)"
        return True, ""

    # ------------------------------------------------------------ search
    def search(self, query: str, role: str = "claims_manager", version: str | None = None, k: int = 5,
               history: bool = False, mode: str = "hybrid", graph: bool = True, trace: dict | None = None,
               owned: set | None = None, prior: bool = True) -> list[dict]:
        n = len(self.chunks)
        ok = np.zeros(n, dtype=bool)
        dropped = defaultdict(int)
        for i in range(n):
            a, why = self.allowed(i, role, version, history, owned)
            ok[i] = a
            if not a:
                dropped[why] += 1
        ranks = {}
        if mode in ("hybrid", "bm25"):
            s = self.bm25.get_scores(tokens(query))
            order = [i for i in np.argsort(-s) if ok[i] and s[i] > 0][:50]
            ranks["bm25"] = order
        if mode in ("hybrid", "dense"):
            ds = self._dense_scores(query)
            if ds is not None:
                ranks["dense"] = [i for i in np.argsort(-ds) if ok[i]][:50]
        ids = [x for x in ID.findall(query) if not re.fullmatch(r"[A-Z]\d", x) or x[0] in "ABCDEFGKNPRS"]
        if ids:  # exact identifiers fail closed: chunks that contain the identifier form their own ranked list
            exact = [i for i in range(n) if ok[i] and all(x in self.chunks[i].text or x in self.chunks[i].label for x in ids)]
            if exact and len(exact) < 40:
                ranks["exact_id"] = exact
        fused = defaultdict(float)
        for lst in ranks.values():
            for r, i in enumerate(lst):
                fused[i] += 1.0 / (RRF_K + r + 1)
        if prior:
            for i in fused:
                fused[i] *= PRIOR.get(self.docs[self.chunks[i].doc_id].doc_type, 0.8)
        top = sorted(fused, key=lambda i: (-fused[i], self.docs[self.chunks[i].doc_id].authority_rank, i))
        results = [self._hit(i, fused[i], "search") for i in top[: max(k, 8)]]
        if graph:
            results = self._expand(results, ok, k)
        results = results[:k] if not graph else results[: k + 3]
        if trace is not None:
            trace.update(query=query, role=role, version=version, history=history, mode=mode,
                         filtered_out=dict(dropped), candidates={m: len(l) for m, l in ranks.items()},
                         top=[{"cite": r["cite"], "score": round(r["score"], 4), "via": r["via"]} for r in results])
        return results

    def _hit(self, i: int, score: float, via: str) -> dict:
        ch = self.chunks[i]
        d = self.docs[ch.doc_id]
        return {"chunk_id": ch.chunk_id, "cite": ch.cite, "file": ch.file, "label": ch.label, "text": ch.text,
                "doc_type": d.doc_type, "status": d.status, "status_reason": d.status_reason,
                "version": d.version, "effective_from": d.effective_from.isoformat() if d.effective_from else None,
                "effective_to": d.effective_to.isoformat() if d.effective_to else None, "region": d.region,
                "score": score, "via": via, "instruction_like": ch.instruction_like}

    def _expand(self, results: list[dict], ok, k: int) -> list[dict]:
        idx = {ch.chunk_id: i for i, ch in enumerate(self.chunks)}
        have = {r["chunk_id"] for r in results}
        added = []
        priority = {"amends": 0, "withdraws": 0, "replaces": 0, "refers_to": 1, "uses_term": 2}
        for r in results[:4]:
            for e in sorted(self.neighbors.get(r["chunk_id"], []), key=lambda e: priority.get(e["type"], 3)):
                j = idx.get(e["dst"])
                if j is None or e["dst"] in have or not ok[j]:
                    continue
                if e["type"] == "uses_term" and len([a for a in added if a["via"].startswith("uses_term")]) >= 2:
                    continue
                h = self._hit(j, r["score"] * 0.9, f"{e['type']} {e.get('via', '')} from {r['cite']}".strip())
                if e.get("status"):
                    h["edge_status"] = e["status"]
                added.append(h)
                have.add(e["dst"])
        # Interleave: keep the first k search hits, then the graph neighbours of the top hits.
        return results[:k] + added[:4] + results[k:]
