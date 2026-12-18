"""The seed keeps every §9 guarantee whatever day it runs on."""

from collections import Counter
from datetime import date, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import select

from accountable import clock, db
from accountable.crm.dashboard import month_starts
from accountable.crm.stages import STAGES, USUAL_PROBABILITY, is_late
from accountable.crm.tables import (
    activities,
    contacts,
    deals,
    organizations,
    stage_changes,
)
from accountable.seed import seed
from tests.conftest import FakeClock

RUN_DATES = [
    date(2026, 12, 15),
    date(2027, 3, 1),
    date(2027, 1, 1),
    date(2028, 2, 29),
    date(2026, 12, 31),
]


@pytest.fixture(params=RUN_DATES, ids=str)
def seeded(request, db_path, monkeypatch):
    fake = FakeClock(request.param)
    monkeypatch.setattr(clock, "today", fake.today)
    monkeypatch.setattr(clock, "now", fake.now)
    seed()
    with db.get_engine().connect() as conn:
        yield request.param, conn


def all_rows(conn, table):
    return conn.execute(select(table)).all()


def test_counts_and_variety(seeded):
    _, conn = seeded
    orgs = all_rows(conn, organizations)
    people = all_rows(conn, contacts)
    deal_rows = all_rows(conn, deals)
    acts = all_rows(conn, activities)

    assert len(orgs) == 12
    assert len({o.industry for o in orgs}) >= 6
    deal_orgs = {d.organization_id for d in deal_rows}
    assert any(o.id not in deal_orgs for o in orgs)

    assert len(people) == 40
    assert Counter(p.status for p in people) == {
        "lead": 15,
        "qualified": 10,
        "customer": 15,
    }
    assert sum(1 for p in people if p.organization_id is None) == 3

    assert len(deal_rows) == 45
    stages = Counter(d.stage for d in deal_rows)
    assert set(stages) == set(STAGES)
    assert stages["won"] == 20 and stages["lost"] == 7
    assert all(2_000_00 <= d.value_cents <= 80_000_00 for d in deal_rows if d.stage == "won")
    assert sum(1 for d in deal_rows if d.probability != USUAL_PROBABILITY[d.stage]) == 3
    assert any(d.organization_id is None for d in deal_rows)
    assert any(d.contact_id is None for d in deal_rows)

    assert 100 <= len(acts) <= 140
    assert {a.type for a in acts} == {"note", "call", "email"}
    assert all(a.contact_id or a.deal_id for a in acts)


def test_dates_relative_to_today(seeded):
    today, conn = seeded
    deal_rows = all_rows(conn, deals)
    window = month_starts(today)
    won_months = {(d.close_date.year, d.close_date.month) for d in deal_rows if d.stage == "won"}
    assert won_months == {(s.year, s.month) for s in window}
    assert all(window[0] <= d.close_date <= today for d in deal_rows if d.stage in ("won", "lost"))

    late = [d for d in deal_rows if is_late(d.stage, d.close_date, today)]
    assert 3 <= len(late) <= 4
    upcoming = [
        d
        for d in deal_rows
        if d.stage not in ("won", "lost") and d.close_date and d.close_date >= today
    ]
    assert all(d.close_date <= today + timedelta(days=125) for d in upcoming)

    now = clock.stamp()
    assert all(a.occurred_at <= now for a in all_rows(conn, activities))
    assert all(s.changed_at <= now for s in all_rows(conn, stage_changes))


def test_follow_ups(seeded):
    today, conn = seeded
    follow = [a for a in all_rows(conn, activities) if a.follow_up_date]
    assert len(follow) == 15
    pending = [a for a in follow if not a.follow_up_done]
    assert sum(1 for a in pending if a.follow_up_date < today) == 4
    assert sum(1 for a in pending if a.follow_up_date == today) == 2
    assert sum(1 for a in pending if today < a.follow_up_date <= today + timedelta(days=14)) == 6
    assert sum(1 for a in follow if a.follow_up_done) == 3


def test_won_main_contacts_are_customers(seeded):
    _, conn = seeded
    status = {c.id: c.status for c in all_rows(conn, contacts)}
    for d in all_rows(conn, deals):
        if d.stage == "won" and d.contact_id:
            assert status[d.contact_id] == "customer"


def test_stage_histories_are_consistent(seeded):
    _, conn = seeded
    history: dict[int, list] = {}
    for row in conn.execute(
        select(stage_changes).order_by(stage_changes.c.changed_at, stage_changes.c.id)
    ):
        history.setdefault(row.deal_id, []).append(row)
    for d in all_rows(conn, deals):
        steps = history[d.id]
        assert steps[0].from_stage is None
        assert steps[-1].to_stage == d.stage
        for a, b in pairwise(steps):
            assert b.from_stage == a.to_stage
            assert a.changed_at < b.changed_at
        assert d.created_at == steps[0].changed_at


def test_positions(seeded):
    _, conn = seeded
    by_stage: dict[str, list[int]] = {}
    for d in all_rows(conn, deals):
        by_stage.setdefault(d.stage, []).append(d.position)
    for positions in by_stage.values():
        assert sorted(positions) == list(range(len(positions)))


def test_reseeding_twice_gives_a_clean_data_set(seeded):
    _, conn = seeded
    conn.close()
    seed()
    with db.get_engine().connect() as fresh:
        assert len(all_rows(fresh, deals)) == 45
        assert len(all_rows(fresh, organizations)) == 12
        assert len(all_rows(fresh, contacts)) == 40


def test_app_seeds_a_new_database(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from accountable.main import app

    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "fresh.db"))
    db.reset_engine()
    try:
        with TestClient(app, base_url="http://127.0.0.1") as client:
            assert len(client.get("/api/deals").json()) == 45
            client.delete(
                f"/api/organizations/{client.get('/api/organizations').json()[0]['id']}?mode=all"
            )
        # A restart keeps the data as it is: it only seeds a new database.
        db.reset_engine()
        with TestClient(app, base_url="http://127.0.0.1") as client:
            assert len(client.get("/api/organizations").json()) == 11
    finally:
        db.reset_engine()
