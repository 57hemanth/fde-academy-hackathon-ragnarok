"""Read the whole data room and write the ingestion health report.

    python -m app.ingest.run [--no-cache]

The report lists every file: its kind, how it was read, confidence and warnings. A file that produced no text is
flagged, so a skipped scan can never go unnoticed.
"""
from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

from .extract import extract

ROOT = Path(__file__).resolve().parents[2]


def data_dir() -> Path:
    return Path(os.environ.get("DATA_DIR", ROOT / "data")).resolve()


def run(use_cache: bool = True) -> list[dict]:
    docs_root = data_dir() / "documents"
    files = sorted(p for p in docs_root.rglob("*") if p.is_file() and not p.name.startswith("."))
    results = []
    for p in files:
        t = time.time()
        r = extract(p, docs_root, use_cache=use_cache)
        r["seconds"] = round(time.time() - t, 1)
        results.append(r)
        chars = sum(len(pg.get("text") or "") for pg in r["pages"] if pg.get("role") != "cross-check")
        methods = sorted({pg["method"] for pg in r["pages"]})
        print(f"{r['rel'][:62]:62s} {r['kind']:6s} {chars:7d} chars {r['cache']:4s} {r['seconds']:5.1f}s "
              f"{','.join(methods)[:60]} {'! ' + '; '.join(r['warnings']) if r['warnings'] else ''}", file=sys.stderr)
    return results


def write_report(results: list[dict], path: Path) -> None:
    lines = ["# Ingestion report", "", f"{len(results)} files read from `DATA_DIR/documents`.", "",
             "| File | Kind | Read by | Characters | Confidence | Notes |", "|---|---|---|---|---|---|"]
    for r in results:
        main = [pg for pg in r["pages"] if pg.get("role") != "cross-check"]
        chars = sum(len(pg.get("text") or "") for pg in main)
        confs = [pg["confidence"] for pg in main if isinstance(pg.get("confidence"), (int, float))]
        notes = list(r["warnings"])
        if chars == 0:
            notes.insert(0, "NO TEXT")
        if r["meta"].get("tracked_changes"):
            notes.append(f"{len(r['meta']['tracked_changes'])} tracked change(s) kept out of the issued text")
        for s in r["meta"].get("sheets", []):
            if s["state"] != "visible":
                notes.append(f"sheet '{s['sheet']}' is {s['state']}")
        lines.append(f"| {r['rel']} | {r['kind']} | {', '.join(sorted({pg['method'] for pg in main})) or '-'} | {chars} "
                     f"| {min(confs) if confs else '-'} | {'; '.join(notes)} |")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-cache", action="store_true")
    a = ap.parse_args()
    res = run(use_cache=not a.no_cache)
    write_report(res, ROOT / "docs" / "ingestion_report.md")
    print(f"read {len(res)} files; report at docs/ingestion_report.md")
