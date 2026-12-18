"""Read-only access to the claims database, scoped by who is asking.

Three layers keep it read-only: the file is opened with mode=ro, SQLite's authorizer refuses every statement that is
not a read, and only single SELECT statements are accepted from the agent's SQL tool.
Scoping happens inside the query, never after it: a customer's queries run against views that contain only their
own rows, and contact details are masked in the views an executive sees.
"""
from __future__ import annotations

import os
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
READ_OPS = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION}
TABLES = ["customers", "policies", "claims", "claim_items", "surveys", "payments", "garages", "staff", "grievances"]


def db_path() -> Path:
    base = Path(os.environ.get("DATA_DIR", ROOT / "data")).resolve()
    return base / "database" / "lanesure_claims.db"


def mask(value: str | None, keep: int = 4) -> str | None:
    """Mask a phone number or email to its last `keep` characters."""
    if not value:
        return value
    s = str(value)
    return "•" * max(0, len(s) - keep) + s[-keep:]


def _authorizer(action, *args):
    return sqlite3.SQLITE_OK if action in READ_OPS else sqlite3.SQLITE_DENY


def connect(role: str = "claims_manager", customer_id: str | None = None) -> sqlite3.Connection:
    """A read-only connection. For a customer, temp views named after the tables expose only their own rows;
    for an executive, the customer view masks phone and email."""
    con = sqlite3.connect(f"file:{db_path()}?mode=ro", uri=True, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.create_function("mask4", 1, lambda v: mask(v))
    if role == "customer":
        cid = customer_id or ""
        con.executescript(f"""
            CREATE TEMP VIEW my_customers AS SELECT * FROM main.customers WHERE customer_id = '{_safe(cid)}';
            CREATE TEMP VIEW my_policies AS SELECT * FROM main.policies WHERE customer_id = '{_safe(cid)}';
            CREATE TEMP VIEW my_claims AS SELECT c.claim_no, c.policy_no, c.loss_date, c.intimation_date, c.cause, c.loss_city,
                   c.garage_id, c.mode, c.status, c.estimate_amount, c.payable_amount, c.last_updated
              FROM main.claims c JOIN my_policies p USING (policy_no);
            CREATE TEMP VIEW my_payments AS SELECT * FROM main.payments WHERE claim_no IN (SELECT claim_no FROM my_claims);
        """)
    elif role == "claims_executive":
        con.executescript("""
            CREATE TEMP VIEW customers_masked AS SELECT customer_id, full_name, mask4(phone) AS phone, mask4(email) AS email,
                   city, preferred_language FROM main.customers;
            CREATE TEMP VIEW claims_exec AS SELECT claim_no, policy_no, loss_date, intimation_date, cause, loss_city, garage_id,
                   mode, status, estimate_amount, payable_amount, approver_id, rejection_reason, last_updated FROM main.claims;
        """)
    con.set_authorizer(_authorizer)  # from here on, only reads are allowed
    return con


def _safe(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9\-]", "", s)


# Which relations the agent's SQL tool may read, per role. Anything else is refused before the query runs.
ALLOWED = {
    "customer": {"my_customers", "my_policies", "my_claims", "my_payments"},
    "claims_executive": {"customers_masked", "claims_exec", "policies", "claim_items", "surveys", "payments", "garages",
                         "staff", "grievances"},
    "claims_manager": set(TABLES),
}


def check_select(sql: str, role: str) -> str | None:
    """Return an error message if the SQL is not a single SELECT over relations this role may read."""
    s = sql.strip().rstrip(";")
    if ";" in s:
        return "Only one statement is allowed."
    if not re.match(r"(?is)^\s*(select|with)\b", s):
        return "Only SELECT queries are allowed; the database is read-only."
    if re.search(r"(?i)\b(insert|update|delete|drop|alter|create|attach|detach|pragma|replace|vacuum)\b", s):
        return "Only SELECT queries are allowed; the database is read-only."
    used = {m.lower() for m in re.findall(r"(?i)\b(?:from|join)\s+([A-Za-z_][\w.]*)", s)}
    used = {u.split(".")[-1] for u in used}
    ctes = {m.lower() for m in re.findall(r"(?i)\b([A-Za-z_]\w*)\s+as\s*\(", s)}
    bad = used - ctes - ALLOWED.get(role, set())
    if bad:
        return f"Not available to role {role}: {', '.join(sorted(bad))}. Allowed: {', '.join(sorted(ALLOWED.get(role, [])))}."
    return None
