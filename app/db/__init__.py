"""Read-only, role-scoped database access."""
from .access import connect, check_select, mask, ALLOWED, TABLES, db_path  # noqa: F401
