"""A temporary database per test, a TestClient, a fixed clock and small factories."""

import os
from datetime import UTC, date, datetime, timedelta
from itertools import count

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db

# A database URL would win over the test file's path: drop it, so the tests
# never reach the user's database.
os.environ.pop("ACCOUNTABLE_DATABASE_URL", None)

TODAY = date(2026, 12, 15)


class FakeClock:
    """A fixed today, and a now that moves on one second per call, so
    entries written in one test have a clear order."""

    def __init__(self, today: date):
        self.today_value = today
        self._ticks = count()

    def today(self) -> date:
        return self.today_value

    def now(self) -> datetime:
        base = datetime(
            self.today_value.year,
            self.today_value.month,
            self.today_value.day,
            9,
            tzinfo=UTC,
        )
        return base + timedelta(seconds=next(self._ticks))


@pytest.fixture
def fake_clock(monkeypatch) -> FakeClock:
    fake = FakeClock(TODAY)
    monkeypatch.setattr(clock, "today", fake.today)
    monkeypatch.setattr(clock, "now", fake.now)
    return fake


@pytest.fixture
def db_path(tmp_path, monkeypatch):
    path = tmp_path / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()
    # Tables exist before the app starts, so it doesn't seed: tests start empty.
    db.create_all()
    yield path
    db.reset_engine()


@pytest.fixture
def client(db_path, fake_clock):
    from accountable.main import app

    with TestClient(app, base_url="http://127.0.0.1") as test_client:
        yield test_client


class Factory:
    def __init__(self, client: TestClient):
        self.client = client

    def _post(self, path: str, **body) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.json()
        return response.json()

    def organization(self, name="Acme Corp", **fields) -> dict:
        return self._post("/api/organizations", name=name, **fields)

    def contact(self, name="Jane Doe", **fields) -> dict:
        return self._post("/api/contacts", name=name, **fields)

    def deal(self, name="Website redesign", stage="new", value_cents=1_000_000, **fields) -> dict:
        return self._post("/api/deals", name=name, stage=stage, value_cents=value_cents, **fields)

    def activity(self, description="Called about the quote", type="call", **fields) -> dict:
        fields.setdefault("occurred_at", "2026-12-10T10:00:00Z")
        return self._post("/api/activities", description=description, type=type, **fields)


@pytest.fixture
def make(client) -> Factory:
    return Factory(client)
