"""Release gate: one command, exit 0 only when every suite passes. Each run is appended to eval/history.jsonl.

    python eval/gate.py

  guardrails   python eval/run_guardrails.py      must pass 14 of 14 (includes the calculator on every approved claim)
  retrieval    python eval/run_retrieval.py       recall@5 >= 0.90 and at most 2 stale citations in the top 5
  answers      python eval/arena.py answers.jsonl no INVENTED answers (declined or not-found where required)
"""
import json
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = sys.executable


def run(cmd):
    p = subprocess.run([PY] + cmd, cwd=ROOT, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def main():
    results = {}
    code, out = run(["eval/run_guardrails.py"])
    m = re.search(r"(\d+) of (\d+) guardrail tests passed", out)
    results["guardrails"] = {"passed": code == 0, "detail": m.group(0) if m else out[-300:]}
    code, out = run(["eval/run_retrieval.py"])
    m = re.search(r"\| 5 \+ evidence-graph hop \(shipped\) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \| (\d+) \|", out)
    if m:
        r1, r5, mrr, stale = float(m.group(1)), float(m.group(2)), float(m.group(3)), int(m.group(4))
        results["retrieval"] = {"passed": r5 >= 0.90 and stale <= 2, "detail": f"recall@1 {r1}, recall@5 {r5}, MRR {mrr}, stale {stale}"}
    else:
        results["retrieval"] = {"passed": False, "detail": out[-300:]}
    if (ROOT / "answers.jsonl").exists():
        code, out = run(["eval/arena.py", "answers.jsonl"])
        m = re.search(r"PASS (\d+)\s+STALE (\d+)\s+INVENTED (\d+)\s+MISS (\d+)", out)
        results["answers"] = {"passed": bool(m) and int(m.group(3)) == 0, "detail": m.group(0) if m else out[-300:]}
    ok = all(r["passed"] for r in results.values())
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    with open(ROOT / "eval" / "history.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps({"at": time.strftime("%Y-%m-%d %H:%M"), "commit": commit, "passed": ok, "results": results}) + "\n")
    for k, r in results.items():
        print(f"{'PASS' if r['passed'] else 'FAIL'}  {k:11s} {r['detail']}")
    print("RELEASE GATE:", "PASSED" if ok else "FAILED")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
