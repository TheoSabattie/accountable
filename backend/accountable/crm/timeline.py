"""Deal and contact timelines (R9, concern 8).

A module of its own because it reads activities, stage changes and deals
together. Only stage changes with a `from_stage` are shown; the row written
when a deal is created stays out of timelines.
"""

from sqlalchemy import Connection, or_, select

from accountable.crm.activities import activity_out, activity_select
from accountable.crm.tables import activities, deals, stage_changes


def _stage_select():
    return (
        select(stage_changes, deals.c.name.label("deal_name"))
        .select_from(stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id))
        .where(stage_changes.c.from_stage.is_not(None))
    )


def stage_change_out(row) -> dict:
    return {
        "id": row.id,
        "from_stage": row.from_stage,
        "to_stage": row.to_stage,
        "changed_at": row.changed_at,
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
    }


def _merge(activity_rows, stage_rows) -> list[dict]:
    entries = [
        {"kind": "activity", "at": row.occurred_at, **activity_out(row)} for row in activity_rows
    ] + [
        {"kind": "stage_change", "at": row.changed_at, **stage_change_out(row)}
        for row in stage_rows
    ]
    # Newest first. An activity's time is to the minute, so on the same second
    # the stage change, timed to the second, is the later one.
    entries.sort(key=lambda e: (e["at"], e["kind"] == "stage_change", e["id"]), reverse=True)
    return entries


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    activity_rows = conn.execute(activity_select().where(activities.c.deal_id == deal_id)).all()
    stage_rows = conn.execute(_stage_select().where(stage_changes.c.deal_id == deal_id)).all()
    return _merge(activity_rows, stage_rows)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """The contact's activities, plus the activities and stage changes of the
    deals they are currently the main contact for, each entry once."""
    main_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    activity_rows = conn.execute(
        activity_select().where(
            or_(
                activities.c.contact_id == contact_id,
                activities.c.deal_id.in_(main_deals),
            )
        )
    ).all()
    stage_rows = conn.execute(_stage_select().where(stage_changes.c.deal_id.in_(main_deals))).all()
    return _merge(activity_rows, stage_rows)
