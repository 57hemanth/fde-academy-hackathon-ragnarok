"""A small, safe evaluator for spreadsheet formulas saved without their values.

It supports numbers, cell references (A1, $B$2, Sheet!B2), + - * / and parentheses, and ROUND, SUM, MIN and MAX.
It parses with Python's `ast` module and walks only the allowed node types, so nothing in a cell is ever executed.
Anything else is left as the formula text and reported, never guessed.
"""
from __future__ import annotations

import ast
import re

REF = re.compile(r"(?:(?P<sheet>'[^']+'|[A-Za-z_][\w.]*)!)?\$?(?P<col>[A-Z]{1,3})\$?(?P<row>\d+)")
FUNCS = {"ROUND": lambda x, n=0: round(x + 0.0, int(n)), "SUM": lambda *a: sum(a), "MIN": min, "MAX": max}


def evaluate_workbook(wb) -> dict:
    """Return {(sheet, coordinate): value} for every formula cell that evaluates."""
    raw = {(ws.title, c.coordinate): c.value for ws in wb.worksheets for row in ws.iter_rows() for c in row}
    done: dict = {}

    def value(sheet: str, coord: str, depth: int = 0):
        key = (sheet, coord)
        if key in done:
            return done[key]
        v = raw.get(key)
        if isinstance(v, str) and v.startswith("=") and depth < 50:
            v = _eval(v[1:], sheet, lambda s, c: value(s, c, depth + 1))
        done[key] = v
        return v

    out = {}
    for (sheet, coord), v in raw.items():
        if isinstance(v, str) and v.startswith("="):
            r = value(sheet, coord)
            if isinstance(r, (int, float)):
                out[(sheet, coord)] = r
    return out


def _eval(expr: str, sheet: str, lookup):
    names = {}

    def sub(m):
        s = (m.group("sheet") or sheet).strip("'")
        name = f"__ref{len(names)}"
        names[name] = lookup(s, f"{m.group('col')}{m.group('row')}")
        return name

    py = REF.sub(sub, expr)
    try:
        tree = ast.parse(py, mode="eval")
    except SyntaxError:
        return "=" + expr
    try:
        return _walk(tree.body, names)
    except Exception:
        return "=" + expr


def _walk(node, names):
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return node.value
    if isinstance(node, ast.Name):
        v = names[node.id]
        if not isinstance(v, (int, float)):
            raise ValueError("non-numeric reference")
        return v
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        return -_walk(node.operand, names)
    if isinstance(node, ast.BinOp):
        a, b = _walk(node.left, names), _walk(node.right, names)
        ops = {ast.Add: a + b, ast.Sub: a - b, ast.Mult: a * b}
        if type(node.op) in ops:
            return ops[type(node.op)]
        if isinstance(node.op, ast.Div):
            return a / b
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id.upper() in FUNCS:
        return FUNCS[node.func.id.upper()](*[_walk(a, names) for a in node.args])
    raise ValueError(f"unsupported formula element: {type(node).__name__}")
