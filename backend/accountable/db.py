"""Engine, shared metadata and one transaction per request."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection, Engine, MetaData, create_engine, event, inspect

from accountable import config

metadata = MetaData()

_engine: Engine | None = None


def _make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        config.db_path().parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})

        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_connection, _record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        return engine
    return create_engine(url)


def get_engine() -> Engine:
    """The process-wide engine, created on first use from the settings."""
    global _engine
    if _engine is None:
        _engine = _make_engine(config.database_url())
    return _engine


def reset_engine() -> None:
    """Forget the engine, so the next call reads the settings again (tests)."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def is_new_database() -> bool:
    """True when the database has none of the tables yet."""
    return not inspect(get_engine()).get_table_names()


def create_all() -> None:
    # Import the tables of every area so they register on the shared metadata.
    import accountable.crm.tables  # noqa: F401

    metadata.create_all(get_engine())


def get_conn() -> Iterator[Connection]:
    """One connection in one transaction per request, committed before the response."""
    with get_engine().begin() as conn:
        yield conn


Conn = Annotated[Connection, Depends(get_conn, scope="function")]
