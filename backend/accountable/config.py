"""Settings read from the environment."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"


def db_path() -> Path:
    """The SQLite file, from ACCOUNTABLE_DB_PATH or data/accountable.db."""
    return Path(os.environ.get("ACCOUNTABLE_DB_PATH") or DEFAULT_DB_PATH)


def database_url() -> str:
    """A SQLAlchemy URL, so a Postgres URL can replace the SQLite file later."""
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or f"sqlite:///{db_path()}"
