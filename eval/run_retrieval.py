"""Measure retrieval with generation off.

    python eval/run_retrieval.py                 # the shipped configuration
    python eval/run_retrieval.py --ablation      # one variable at a time, written to eval/retrieval_results.md

For each question in eval/retrieval_golden.jsonl the retriever returns ranked chunks; a hit is a returned citation that
contains a gold citation (or a gold citation contains it, for file-level gold). Metrics:
  recall@1, recall@5   share of answerable questions with a gold citation at rank 1 / in the top 5
  MRR                  mean of 1/rank of the first gold citation
  stale@5              returned citations from documents that are not in force (draft, withdrawn, proposed, lapsed,
                       other insurer, unreadable), per question; should be 0
  no-answer top score  for questions LaneSure's data cannot answer, the best BM25 score (used to set abstention)
Broken down by question type and by source modality.
"""
from __future__ import annotations

import argparse
import os
import json
import sys
import time
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.core.corpus import Corpus  # noqa: E402
from app.retrieval import Retriever  # noqa: E402
from app.core.corpus import load_env  # noqa: E402

load_env()
MODELS = [m.split("|") for m in os.environ.get("LLM_CHAIN", "").split(",") if m.count("|") == 2]


CONFIGS = {
    "1 BM25 only, no filters": dict(mode="bm25", graph=False, filters=False, prior=False),
    "2 + dense embeddings (RRF)": dict(mode="hybrid", graph=False, filters=False, prior=False),
    "3 + in-force / version filters": dict(mode="hybrid", graph=False, filters=True, prior=False),
    "4 + authority prior": dict(mode="hybrid", graph=False, filters=True, prior=True),
    "5 + evidence-graph hop (shipped)": dict(mode="hybrid", graph=True, filters=True, prior=True),
}
# Model-based options, measured with --models (they call free models: about 55 calls each)
MODEL_CONFIGS = {
    "6 + query rewrite (model)": dict(mode="hybrid", graph=True, filters=True, prior=True, rewrite=True),
    "7 + LLM rerank of the top 10 (model)": dict(mode="hybrid", graph=True, filters=True, prior=True, rerank=True),
}


def norm(s: str) -> str:
    return "".join(ch for ch in s.lower() if ch.isalnum())


def is_hit(cite: str, gold: list[str]) -> bool:
    c = norm(cite)
    return any(norm(g) in c or (c in norm(g) and len(c) > 12) for g in gold)


def run(r: Retriever, golden: list[dict], cfg: dict, k: int = 5) -> dict:
    stats = defaultdict(lambda: {"n": 0, "r1": 0, "r5": 0, "mrr": 0.0})
    stale, rows, t0 = 0, [], time.time()
    for g in golden:
        version = g.get("version") if cfg["filters"] else None
        q = g["q"]
        if cfg.get("rewrite"):
            from app.agent.extras import rewrite_query
            q, _ = rewrite_query(MODELS, q)
        hits = r.search(q, role="claims_manager", version=version, k=10 if cfg.get("rerank") else k,
                        history=(not cfg["filters"]) or g.get("history", False),
                        mode=cfg["mode"], graph=cfg["graph"], prior=cfg["prior"])
        if cfg.get("rerank"):
            from app.agent.extras import rerank
            hits, _ = rerank(MODELS, g["q"], hits)
        cites = [h["cite"] for h in hits][: k + (3 if cfg["graph"] else 0)]
        stale += sum(1 for h in hits[:k] if h["status"] not in ("in_force", "reference"))
        if g.get("no_answer"):
            rows.append({"id": g["id"], "no_answer": True, "top": cites[:2]})
            continue
        rank = next((i + 1 for i, c in enumerate(cites) if is_hit(c, g["gold"])), None)
        for seg in ("all", f"type:{g['type']}", f"modality:{g['modality']}"):
            s = stats[seg]
            s["n"] += 1
            s["r1"] += rank == 1
            s["r5"] += rank is not None and rank <= (k + (3 if cfg["graph"] else 0))
            s["mrr"] += 1 / rank if rank else 0
        rows.append({"id": g["id"], "rank": rank, "top": cites[:3], "gold": g["gold"]})
    return {"stats": {k_: {"n": v["n"], "recall@1": round(v["r1"] / v["n"], 3), "recall@5": round(v["r5"] / v["n"], 3),
                           "mrr": round(v["mrr"] / v["n"], 3)} for k_, v in stats.items()},
            "stale": stale, "rows": rows, "ms_per_query": round((time.time() - t0) * 1000 / len(golden), 1)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ablation", action="store_true")
    ap.add_argument("--models", action="store_true", help="also measure query rewrite and LLM rerank (calls free models)")
    ap.add_argument("--golden", default=str(ROOT / "eval" / "retrieval_golden.jsonl"))
    a = ap.parse_args()
    golden = [json.loads(l) for l in open(a.golden, encoding="utf-8") if l.strip()]
    c = Corpus()
    r = Retriever(c)
    configs = CONFIGS if a.ablation else {"5 + evidence-graph hop (shipped)": CONFIGS["5 + evidence-graph hop (shipped)"]}
    if a.models:
        configs = dict(configs) | MODEL_CONFIGS
    _orig = r.allowed
    out = ["# Retrieval results", "", f"{len(golden)} questions in `eval/retrieval_golden.jsonl` "
           f"({sum(1 for g in golden if g.get('no_answer'))} with no answer in LaneSure's data). Generation is off.", "",
           "| Configuration | recall@1 | recall@5 | MRR | stale citations in top 5 | ms / query |", "|---|---|---|---|---|---|"]
    results = {}
    for name, cfg in configs.items():
        if not cfg["filters"]:
            r.allowed = lambda i, role, version, history, owned=None: (True, "")
        else:
            r.allowed = _orig
        res = run(r, golden, cfg)
        results[name] = res
        s = res["stats"]["all"]
        out.append(f"| {name} | {s['recall@1']} | {s['recall@5']} | {s['mrr']} | {res['stale']} | {res['ms_per_query']} |")
        print(name, s, "stale", res["stale"], file=sys.stderr)
    r.allowed = _orig
    best = results["5 + evidence-graph hop (shipped)"]
    out += ["", "## Shipped configuration by segment", "", "| Segment | n | recall@1 | recall@5 | MRR |", "|---|---|---|---|---|"]
    for seg, s in sorted(best["stats"].items()):
        out.append(f"| {seg} | {s['n']} | {s['recall@1']} | {s['recall@5']} | {s['mrr']} |")
    out += ["", "## Misses in the shipped configuration", ""]
    for row in best["rows"]:
        if not row.get("no_answer") and not row["rank"]:
            out.append(f"- {row['id']}: gold {row['gold']}; got {row['top']}")
    out += ["", "_Recall@5 counts the top 5 search results plus up to 3 chunks added by the evidence-graph hop "
                "in configuration 5, which is what the agent receives._", ""]
    (ROOT / "eval" / "retrieval_results.md").write_text("\n".join(out), encoding="utf-8")
    print("\n".join(out))


if __name__ == "__main__":
    main()
