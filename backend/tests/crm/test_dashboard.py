"""Dashboard figures against hand-computed values on a small fixed data set."""

from datetime import date
from itertools import pairwise

from sqlalchemy import insert

from accountable import db
from accountable.crm.dashboard import month_starts
from accountable.crm.tables import deals, stage_changes


def put_deal(
    name,
    stage,
    value,
    close_date=None,
    probability=None,
    created="2026-06-01",
    history=(),
):
    """Inserts a deal straight into the database with a chosen history."""
    from accountable.crm.stages import USUAL_PROBABILITY

    with db.get_engine().begin() as conn:
        deal_id = conn.execute(
            insert(deals)
            .values(
                name=name,
                stage=stage,
                value_cents=value * 100,
                probability=USUAL_PROBABILITY[stage] if probability is None else probability,
                close_date=date.fromisoformat(close_date) if close_date else None,
                position=0,
                created_at=f"{created}T10:00:00Z",
                updated_at=f"{created}T10:00:00Z",
            )
            .returning(deals.c.id)
        ).scalar_one()
        steps = [None, *(history or [stage])]
        for i, (a, b) in enumerate(pairwise(steps)):
            conn.execute(
                insert(stage_changes).values(
                    deal_id=deal_id,
                    from_stage=a,
                    to_stage=b,
                    changed_at=f"{created}T10:00:0{i}Z",
                )
            )
    return deal_id


def fixed_data():
    # Won: 2 this month, 1 last month, 1 in January 2026, 1 too old (2025-12).
    put_deal(
        "W1",
        "won",
        10_000,
        "2026-12-03",
        history=["new", "qualified", "proposal", "negotiation", "won"],
    )
    put_deal("W2", "won", 5_000, "2026-12-10", history=["proposal", "won"])
    put_deal("W3", "won", 8_000, "2026-11-20", history=["new", "won"])
    put_deal("W4", "won", 2_000, "2026-01-01", created="2025-11-01", history=["new", "won"])
    put_deal("W5", "won", 99_000, "2025-12-31", created="2025-10-01")
    # Lost: 1 inside the window, after reaching negotiation.
    put_deal(
        "L1",
        "lost",
        4_000,
        "2026-10-05",
        history=["new", "qualified", "proposal", "negotiation", "lost"],
    )
    # Open deals.
    put_deal("N1", "new", 1_000, history=["new"])
    put_deal("Q1", "qualified", 2_000, "2026-12-01", history=["new", "qualified"])
    put_deal("P1", "proposal", 3_000, probability=50, history=["qualified", "proposal"])
    put_deal("G1", "negotiation", 6_000, history=["new", "negotiation"])


def test_month_window_crosses_the_year():
    starts = month_starts(date(2026, 1, 1))
    assert starts[0] == date(2025, 2, 1) and starts[-1] == date(2026, 1, 1)
    assert len(month_starts(date(2026, 12, 31))) == 12


def test_dashboard_figures(client):
    fixed_data()
    data = client.get("/api/dashboard").json()
    hero = data["hero"]

    assert [m["month"] for m in data["months"]] == [f"2026-{m:02d}" for m in range(1, 13)]
    by_month = {m["month"]: (m["won_cents"], m["won_count"]) for m in data["months"]}
    assert by_month["2026-12"] == (15_000_00, 2)
    assert by_month["2026-11"] == (8_000_00, 1)
    assert by_month["2026-01"] == (2_000_00, 1)
    assert sum(c for _, c in by_month.values()) == 4

    assert hero["won_this_month_cents"] == 15_000_00
    assert hero["won_last_month_cents"] == 8_000_00
    assert hero["won_12m_cents"] == 25_000_00 and hero["won_12m_count"] == 4
    assert hero["lost_12m_count"] == 1
    assert hero["win_rate"] == 80
    assert hero["open_pipeline_cents"] == 12_000_00
    assert hero["open_deals"] == 4
    # 1000×5% + 2000×20% + 3000×50% + 6000×70% = 50 + 400 + 1500 + 4200
    assert hero["expected_revenue_cents"] == 6_150_00
    assert hero["late_deals"] == 1

    assert data["stages"] == [
        {"stage": "new", "count": 1, "value_cents": 1_000_00, "expected_cents": 50_00},
        {
            "stage": "qualified",
            "count": 1,
            "value_cents": 2_000_00,
            "expected_cents": 400_00,
        },
        {
            "stage": "proposal",
            "count": 1,
            "value_cents": 3_000_00,
            "expected_cents": 1_500_00,
        },
        {
            "stage": "negotiation",
            "count": 1,
            "value_cents": 6_000_00,
            "expected_cents": 4_200_00,
        },
    ]

    # Funnel over deals created since 2026-01-01: W1 W2 W3 L1 N1 Q1 P1 G1.
    # Furthest step: W1 won, W2 won (created at proposal), W3 won, L1 negotiation
    # (lost doesn't count), N1 new, Q1 qualified, P1 proposal, G1 negotiation.
    funnel = {f["stage"]: (f["value_cents"] // 100, f["count"], f["share"]) for f in data["funnel"]}
    total = 10_000 + 5_000 + 8_000 + 4_000 + 1_000 + 2_000 + 3_000 + 6_000
    assert funnel["new"] == (total, 8, 100)
    assert funnel["qualified"] == (total - 1_000, 7, round(100 * 38_000 / 39_000))
    assert funnel["proposal"] == (total - 3_000, 6, round(100 * 36_000 / 39_000))
    assert funnel["negotiation"] == (10_000 + 5_000 + 8_000 + 4_000 + 6_000, 5, 85)
    assert funnel["won"] == (23_000, 3, 59)


def test_follow_up_groups_and_recent(client, make):
    jane = make.contact("Jane")
    for desc, due, done in [
        ("overdue", "2026-12-14", False),
        ("today", "2026-12-15", False),
        ("soon", "2026-12-29", False),
        ("later", "2026-12-30", False),
        ("done", "2026-12-01", True),
    ]:
        make.activity(desc, contact_id=jane["id"], follow_up_date=due, follow_up_done=done)
    groups = client.get("/api/dashboard").json()["follow_ups"]
    assert {k: [a["description"] for a in v] for k, v in groups.items()} == {
        "overdue": ["overdue"],
        "today": ["today"],
        "next_14_days": ["soon"],
        "later": ["later"],
    }


def test_recent_activity_is_the_ten_latest(client, make):
    jane = make.contact("Jane")
    for day in range(1, 13):
        make.activity(f"a{day}", contact_id=jane["id"], occurred_at=f"2026-12-{day:02d}T10:00:00Z")
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0})
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["kind"] == "stage_change" and recent[0]["to_stage"] == "proposal"
    assert [e["description"] for e in recent[1:]] == [f"a{d}" for d in range(12, 3, -1)]


def test_dashboard_reflects_a_win_and_a_new_follow_up(client, make):
    jane = make.contact("Jane")
    deal = make.deal(stage="negotiation", value_cents=7_000_00, contact_id=jane["id"])
    before = client.get("/api/dashboard").json()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    make.activity("call back", deal_id=deal["id"], follow_up_date="2026-12-20")
    after = client.get("/api/dashboard").json()
    assert (
        after["hero"]["won_this_month_cents"] == before["hero"]["won_this_month_cents"] + 7_000_00
    )
    assert after["hero"]["open_deals"] == before["hero"]["open_deals"] - 1
    assert after["months"][-1]["won_count"] == 1
    assert [a["description"] for a in after["follow_ups"]["next_14_days"]] == ["call back"]
    done = after["follow_ups"]["next_14_days"][0]
    client.put(f"/api/activities/{done['id']}", json={"follow_up_done": True})
    assert client.get("/api/dashboard").json()["follow_ups"]["next_14_days"] == []


def test_empty_dashboard(client):
    data = client.get("/api/dashboard").json()
    assert data["hero"]["win_rate"] is None
    assert all(f["share"] is None for f in data["funnel"])
    assert data["recent"] == []


def test_funnel_window_starts_at_local_midnight(client, monkeypatch):
    """The window starts at local midnight on the 1st, not midnight UTC."""
    import time

    from accountable.crm.dashboard import funnel

    monkeypatch.setenv("TZ", "America/New_York")
    time.tzset()
    try:
        with db.get_engine().begin() as conn:
            for name, created in (
                ("Before", "2026-01-01T03:00:00Z"),  # 2025/12/31 22:00 in New York
                ("After", "2026-01-01T06:00:00Z"),  # 2026/01/01 01:00 in New York
            ):
                conn.execute(
                    insert(deals).values(
                        name=name,
                        stage="new",
                        value_cents=100,
                        probability=5,
                        position=0,
                        created_at=created,
                        updated_at=created,
                    )
                )
            assert funnel(conn, date(2026, 1, 1))[0]["count"] == 1
    finally:
        monkeypatch.undo()
        time.tzset()
