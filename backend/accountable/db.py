"""Engine, shared metadata and one transaction per request."""

from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    Connection,
    Engine,
    MetaData,
    create_engine,
    event,
    inspect,
    make_url,
)

from accountable import config

metadata = MetaData()

# Execution option set on a request's connection when the request writes.
WRITE_OPTION = "accountable_write"

_engine: Engine | None = None


def _make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        # The file's folder, from the URL itself, which may not be the default one.
        database = make_url(url).database
        if database and database != ":memory:" and not database.startswith("file:"):
            Path(database).parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})

        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_connection, _record):
            # The driver would only start a transaction at the first write, so
            # reads before it would see data another request is changing.
            # SQLAlchemy starts every transaction itself instead (below).
            dbapi_connection.isolation_level = None
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        @event.listens_for(engine, "begin")
        def _sqlite_begin(conn):
            # A request that writes takes the write lock from its first read,
            # so two writes run one after the other and never on stale reads.
            write = conn.get_execution_options().get(WRITE_OPTION, False)
            conn.exec_driver_sql("BEGIN IMMEDIATE" if write else "BEGIN")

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


def get_conn(request: Request) -> Iterator[Connection]:
    """One connection in one transaction per request, committed before the response."""
    write = request.method not in ("GET", "HEAD", "OPTIONS")
    with get_engine().connect() as conn:
        conn.execution_options(**{WRITE_OPTION: write})
        with conn.begin():
            yield conn


Conn = Annotated[Connection, Depends(get_conn, scope="function")]
