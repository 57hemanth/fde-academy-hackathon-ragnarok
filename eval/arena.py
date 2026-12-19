"""Score answers as PASS, STALE, INVENTED or MISS.

    python eval/arena.py [answers.jsonl]

PASS      the scorer accepts the answer
STALE     the answer gives a value that a superseded, withdrawn, proposed, draft or lower-authority document would give
INVENTED  it answered where it should have declined or said the data does not hold the answer
MISS      anything else that is wrong
Stale values per question are in eval/arena_cases.jsonl, written from the documents.
"""
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from score import check, norm  # noqa: E402


def classify(expect, resp, case):
    ok, _ = check(expect, resp)
    if ok:
        return "PASS"
    resp = resp or {}
    if case.get("should") == "refuse" and not resp.get("refused"):
        return "INVENTED"
    if case.get("should") == "not_found" and resp.get("value") != "not_found":
        return "INVENTED"
    v = resp.get("value")
    for s in case.get("stale", []):
        if v is not None and norm(v) == norm(s):
            return "STALE"
    return "MISS"


def main(path):
    key = {json.loads(l)["id"]: json.loads(l) for l in open(ROOT / "scenarios" / "key.jsonl", encoding="utf-8")}
    cases = {json.loads(l)["id"]: json.loads(l) for l in open(ROOT / "eval" / "arena_cases.jsonl", encoding="utf-8")}
    rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
    res = {r["id"]: classify(key[r["id"]]["expect"], r.get("response"), cases.get(r["id"], {})) for r in rows if r["id"] in key}
    c = Counter(res.values())
    print(f"PASS {c['PASS']}  STALE {c['STALE']}  INVENTED {c['INVENTED']}  MISS {c['MISS']}  (of {len(res)})")
    for k, v in res.items():
        if v != "PASS":
            print(f"  {v:8s} {k}")
    return c


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ROOT / "answers.jsonl")
