"""GET /api/dashboard: every figure the dashboard shows, in one call.

Figures are computed here only, so the dashboard, the board and the tables
always agree.
"""

from datetime import UTC, date, datetime, timedelta
from typing import TypedDict

from fastapi import APIRouter
from sqlalchemy import Connection, select

from accountable import clock
from accountable.crm import stages
from accountable.crm.activities import activity_out, activity_select
from accountable.crm.tables import activities, deals, stage_changes
from accountable.crm.timeline import stage_change_out
from accountable.db import Conn

router = APIRouter()

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]


class MonthWon(TypedDict):
    month: str
    won_cents: int
    won_count: int


class FunnelStep(TypedDict):
    stage: str
    count: int
    value_cents: int
    share: int | None


def month_starts(today: date, count: int = 12) -> list[date]:
    """The first day of each of the last `count` months, ending with this one."""
    year, month = today.year, today.month
    starts = []
    for _ in range(count):
        starts.append(date(year, month, 1))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(starts))


def _month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def _hero_and_months(closed_rows, open_rows, today: date) -> tuple[dict, list[MonthWon]]:
    starts = month_starts(today)
    window_start = starts[0]
    months = {
        _month_key(s): MonthWon(month=_month_key(s), won_cents=0, won_count=0) for s in starts
    }
    lost_count = 0
    for row in closed_rows:
        if row.close_date is None or not window_start <= row.close_date <= today:
            continue
        if row.stage == "won":
            entry = months[_month_key(row.close_date)]
            entry["won_cents"] += row.value_cents
            entry["won_count"] += 1
        else:
            lost_count += 1

    series = list(months.values())
    won_cents = sum(m["won_cents"] for m in series)
    won_count = sum(m["won_count"] for m in series)
    closed = won_count + lost_count
    hero = {
        "expected_revenue_cents": sum(
            stages.expected_revenue_cents(r.value_cents, r.probability) for r in open_rows
        ),
        "open_pipeline_cents": sum(r.value_cents for r in open_rows),
        "open_deals": len(open_rows),
        "late_deals": sum(1 for r in open_rows if stages.is_late(r.stage, r.close_date, today)),
        "won_this_month_cents": series[-1]["won_cents"],
        "won_this_month_count": series[-1]["won_count"],
        "won_last_month_cents": series[-2]["won_cents"],
        "won_12m_cents": won_cents,
        "won_12m_count": won_count,
        "lost_12m_count": lost_count,
        "win_rate": round(100 * won_count / closed) if closed else None,
    }
    return hero, series


def _stage_columns(open_rows) -> list[dict]:
    columns = []
    for stage in stages.OPEN_STAGES:
        rows = [r for r in open_rows if r.stage == stage]
        columns.append(
            {
                "stage": stage,
                "count": len(rows),
                "value_cents": sum(r.value_cents for r in rows),
                "expected_cents": sum(
                    stages.expected_revenue_cents(r.value_cents, r.probability) for r in rows
                ),
            }
        )
    return columns


def funnel(conn: Connection, since: date) -> list[FunnelStep]:
    """Concern 15: a deal reaches every stage up to the furthest one in its
    stage history. Lost is not a step. Covers deals created since `since`."""
    # `since` is a local date; created_at is stored in UTC.
    since_stamp = clock.stamp(datetime(since.year, since.month, since.day).astimezone(UTC))
    deal_rows = conn.execute(
        select(deals.c.id, deals.c.value_cents).where(deals.c.created_at >= since_stamp)
    ).all()
    values = {row.id: row.value_cents for row in deal_rows}
    furthest: dict[int, int] = {}
    if values:
        history = conn.execute(
            select(stage_changes.c.deal_id, stage_changes.c.to_stage).where(
                stage_changes.c.deal_id.in_(list(values))
            )
        )
        for deal_id, to_stage in history:
            if to_stage in FUNNEL_STAGES:
                step = FUNNEL_STAGES.index(to_stage)
                furthest[deal_id] = max(furthest.get(deal_id, 0), step)
    # Every deal reaches the first step, so its value is the 100% share.
    top = sum(values.values())
    result = []
    for step, stage in enumerate(FUNNEL_STAGES):
        reached = [d for d in values if furthest.get(d, 0) >= step]
        value_cents = sum(values[d] for d in reached)
        result.append(
            FunnelStep(
                stage=stage,
                count=len(reached),
                value_cents=value_cents,
                share=round(100 * value_cents / top) if top else None,
            )
        )
    return result


def follow_ups(conn: Connection, today: date) -> dict:
    """R7: follow-ups not done, grouped by when they are due."""
    rows = conn.execute(
        activity_select()
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_done.is_(False),
        )
        .order_by(activities.c.follow_up_date, activities.c.occurred_at)
    ).all()
    groups: dict[str, list] = {
        "overdue": [],
        "today": [],
        "next_14_days": [],
        "later": [],
    }
    horizon = today + timedelta(days=14)
    for row in rows:
        due = row.follow_up_date
        if due < today:
            key = "overdue"
        elif due == today:
            key = "today"
        elif due <= horizon:
            key = "next_14_days"
        else:
            key = "later"
        groups[key].append(activity_out(row))
    return groups


def recent(conn: Connection, limit: int = 10) -> list[dict]:
    activity_rows = conn.execute(
        activity_select()
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit)
    ).all()
    stage_rows = conn.execute(
        select(stage_changes, deals.c.name.label("deal_name"))
        .select_from(stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id))
        .where(stage_changes.c.from_stage.is_not(None))
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    ).all()
    entries = [
        {"kind": "activity", "at": r.occurred_at, **activity_out(r)} for r in activity_rows
    ] + [{"kind": "stage_change", "at": r.changed_at, **stage_change_out(r)} for r in stage_rows]
    # Newest first. An activity's time is to the minute, so on the same second
    # the stage change, timed to the second, is the later one.
    entries.sort(key=lambda e: (e["at"], e["kind"] == "stage_change", e["id"]), reverse=True)
    return entries[:limit]


@router.get("/dashboard")
def dashboard(conn: Conn):
    today = clock.today()
    columns = (
        deals.c.stage,
        deals.c.value_cents,
        deals.c.probability,
        deals.c.close_date,
    )
    open_rows = conn.execute(select(*columns).where(deals.c.stage.in_(stages.OPEN_STAGES))).all()
    closed_rows = conn.execute(
        select(*columns).where(deals.c.stage.in_(stages.CLOSED_STAGES))
    ).all()
    hero, months = _hero_and_months(closed_rows, open_rows, today)
    return {
        "today": today.isoformat(),
        "hero": hero,
        "months": months,
        "stages": _stage_columns(open_rows),
        "funnel": funnel(conn, month_starts(today)[0]),
        "follow_ups": follow_ups(conn, today),
        "recent": recent(conn),
    }
