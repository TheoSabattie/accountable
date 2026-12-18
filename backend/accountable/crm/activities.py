"""Activities: notes, calls and emails on a contact, a deal or both."""

from datetime import date, datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Connection, and_, delete, insert, or_, select, update

from accountable import clock
from accountable.crm.stages import ACTIVITY_TYPES
from accountable.crm.tables import activities, contacts, deals
from accountable.db import Conn
from accountable.errors import Checker, RecordId, clean

router = APIRouter()


class ActivityIn(BaseModel):
    type: str | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None


def activity_select():
    """Activities with the names of their contact and deal."""
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def activity_out(row) -> dict:
    return {
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date.isoformat() if row.follow_up_date else None,
        "follow_up_done": bool(row.follow_up_done),
        "contact_id": row.contact_id,
        "contact_name": row.contact_name,
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def get_activity(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).first()
    if row is None:
        raise HTTPException(status_code=404)
    return activity_out(row)


def _check(body: ActivityIn, check: Checker) -> dict:
    values = {
        "type": body.type,
        "description": clean(body.description),
        "occurred_at": clock.stamp(body.occurred_at) if body.occurred_at else None,
        "follow_up_date": body.follow_up_date,
        "follow_up_done": bool(body.follow_up_done),
    }
    if not values["type"]:
        check.add("type", "required")
    elif values["type"] not in ACTIVITY_TYPES:
        check.add("type", "invalid")
    if not values["description"]:
        check.add("description", "required")
    if not values["occurred_at"]:
        check.add("occurred_at", "required")
    return values


def _exists(conn: Connection, table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


@router.post("/activities", status_code=201)
def create_activity(body: ActivityIn, conn: Conn):
    check = Checker()
    values = _check(body, check)
    contact_id, deal_id = body.contact_id, body.deal_id
    if contact_id is None and deal_id is None:
        check.add("link", "missing_link")
    if contact_id is not None and not _exists(conn, contacts, contact_id):
        check.add("contact_id", "not_found")
    if deal_id is not None and not _exists(conn, deals, deal_id):
        check.add("deal_id", "not_found")
    check.raise_if_any()

    # R6: an activity logged on a deal is also linked to the deal's main
    # contact at the time it is logged (concern 8).
    if deal_id is not None and contact_id is None:
        contact_id = conn.execute(select(deals.c.contact_id).where(deals.c.id == deal_id)).scalar()

    if values["follow_up_date"] is None:
        values["follow_up_done"] = False

    stamp = clock.stamp()
    new_id = conn.execute(
        insert(activities)
        .values(
            **values,
            contact_id=contact_id,
            deal_id=deal_id,
            created_at=stamp,
            updated_at=stamp,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return get_activity(conn, new_id)


@router.put("/activities/{activity_id}")
def update_activity(activity_id: RecordId, body: ActivityIn, conn: Conn):
    """Updates the fields that were sent; the links stay as they are."""
    current = get_activity(conn, activity_id)
    sent = body.model_fields_set
    merged = ActivityIn(
        type=body.type if "type" in sent else current["type"],
        description=body.description if "description" in sent else current["description"],
        occurred_at=body.occurred_at if "occurred_at" in sent else current["occurred_at"],
        follow_up_date=body.follow_up_date
        if "follow_up_date" in sent
        else current["follow_up_date"],
        follow_up_done=body.follow_up_done
        if "follow_up_done" in sent
        else current["follow_up_done"],
    )
    check = Checker()
    values = _check(merged, check)
    check.raise_if_any()
    if values["follow_up_date"] is None:
        values["follow_up_done"] = False
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(**values, updated_at=clock.stamp())
    )
    return get_activity(conn, activity_id)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: RecordId, conn: Conn):
    get_activity(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


# Shared by the three delete paths (organization, contact, deal), so the
# counts in a delete dialog and the delete itself always agree.


def activities_removed_with(
    conn: Connection,
    contact_ids: list[int],
    deal_ids: list[int],
    keep_on_contacts: bool = False,
) -> list[int]:
    """Ids of the activities deleted when these contacts and deals are deleted.

    An activity linked to a deleted contact goes, unless it is also linked to a
    deal that is kept: then it stays on that deal (concern 10).

    An activity logged on a deleted deal goes with it (spec §5), except with
    `keep_on_contacts`, used when an organization is deleted with everything
    linked to it: then an activity also linked to a contact who is kept stays
    on that contact (concern 9). Either way no activity is left with no link.
    """
    if not contact_ids and not deal_ids:
        return []
    contact_gone = or_(activities.c.contact_id.is_(None), activities.c.contact_id.in_(contact_ids))
    deal_gone = or_(activities.c.deal_id.is_(None), activities.c.deal_id.in_(deal_ids))
    on_deleted_deal = activities.c.deal_id.in_(deal_ids)
    condition = or_(
        and_(on_deleted_deal, contact_gone) if keep_on_contacts else on_deleted_deal,
        and_(activities.c.contact_id.in_(contact_ids), deal_gone),
    )
    return list(conn.execute(select(activities.c.id).where(condition)).scalars())


def remove_activity_links(
    conn: Connection,
    contact_ids: list[int],
    deal_ids: list[int],
    keep_on_contacts: bool = False,
) -> int:
    """Deletes the activities left with no link, and unlinks the rest.

    Returns the number of activities deleted.
    """
    removed = activities_removed_with(conn, contact_ids, deal_ids, keep_on_contacts)
    if removed:
        conn.execute(delete(activities).where(activities.c.id.in_(removed)))
    if contact_ids:
        conn.execute(
            update(activities)
            .where(activities.c.contact_id.in_(contact_ids))
            .values(contact_id=None)
        )
    if deal_ids:
        conn.execute(
            update(activities).where(activities.c.deal_id.in_(deal_ids)).values(deal_id=None)
        )
    return len(removed)
