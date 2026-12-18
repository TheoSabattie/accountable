"""One transaction per request, from its first read."""

import os

from sqlalchemy import select

from accountable import db
from accountable.crm.tables import organizations


def _conn_for(method: str):
    class FakeRequest:
        pass

    request = FakeRequest()
    request.method = method
    return db.get_conn(request)


def test_reads_run_inside_the_transaction(db_path):
    gen = _conn_for("GET")
    conn = next(gen)
    conn.execute(select(organizations.c.id)).all()
    assert conn.connection.dbapi_connection.in_transaction
    gen.close()


def test_a_write_request_holds_the_write_lock_from_its_first_read(db_path):
    import sqlite3

    gen = _conn_for("POST")
    conn = next(gen)
    conn.execute(select(organizations.c.id)).all()
    # Another connection can't start writing while this request runs.
    other = sqlite3.connect(db_path, timeout=0)
    try:
        other.execute("BEGIN IMMEDIATE")
        raise AssertionError("the write lock was free")
    except sqlite3.OperationalError as error:
        assert "locked" in str(error)
    finally:
        other.close()
        gen.close()


def test_tests_never_use_a_database_url(db_path):
    """An exported ACCOUNTABLE_DATABASE_URL would win over the test file."""
    from accountable import config

    assert "ACCOUNTABLE_DATABASE_URL" not in os.environ
    assert config.database_url() == f"sqlite:///{db_path}"


def test_a_sqlite_url_in_a_new_folder_creates_that_folder(tmp_path):
    target = tmp_path / "some" / "new" / "dir" / "x.db"
    engine = db._make_engine(f"sqlite:///{target}")
    with engine.connect() as conn:
        conn.exec_driver_sql("SELECT 1")
    engine.dispose()
    assert target.parent.is_dir()
