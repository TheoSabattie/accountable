"""Deals: models, list, create, detail, update, delete, stage changes (R2, R3)
and the pipeline order (R8)."""

from datetime import date

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Connection, delete, insert, select, update

from accountable import clock
from accountable.crm import stages
from accountable.crm.activities import activities_removed_with, remove_activity_links
from accountable.crm.tables import contacts, deals, organizations, stage_changes
from accountable.crm.timeline import deal_timeline
from accountable.db import Conn
from accountable.errors import MAX_AMOUNT_CENTS, Checker, RecordId, clean

router = APIRouter()


class DealIn(BaseModel):
    name: str | None = None
    organization_id: RecordId | None = None
    contact_id: RecordId | None = None
    stage: str | None = None
    value_cents: int | None = None
    probability: int | None = None
    close_date: date | None = None
    # The computer's local date, sent by the frontend for Won and Lost.
    today: date | None = None


class MoveIn(BaseModel):
    stage: str
    index: int
    today: date | None = None


# Reading


def deal_select():
    """Deals with the names of their organization and main contact."""
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
    ).select_from(
        deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.contact_id == contacts.c.id
        )
    )


def deal_out(row, today: date) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "organization_id": row.organization_id,
        "organization_name": row.organization_name,
        "contact_id": row.contact_id,
        "contact_name": row.contact_name,
        "stage": row.stage,
        "value_cents": row.value_cents,
        "probability": row.probability,
        "close_date": row.close_date.isoformat() if row.close_date else None,
        "position": row.position,
        "expected_revenue_cents": stages.expected_revenue_cents(row.value_cents, row.probability),
        "is_late": stages.is_late(row.stage, row.close_date, today),
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def list_deals(conn: Connection, *where) -> list[dict]:
    today = clock.today()
    query = deal_select().where(*where).order_by(deals.c.stage, deals.c.position, deals.c.id)
    return [deal_out(row, today) for row in conn.execute(query)]


def get_deal(conn: Connection, deal_id: int) -> dict:
    found = list_deals(conn, deals.c.id == deal_id)
    if not found:
        raise HTTPException(status_code=404)
    return found[0]


# Pipeline order (R8)


def _column(conn: Connection, stage: str, without: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [i for i in conn.execute(query).scalars() if i != without]


def _write_positions(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id, deals.c.position != position)
            .values(position=position)
        )


# Stage changes (R2)


def apply_stage_change(
    conn: Connection,
    deal_id: int,
    from_stage: str,
    to_stage: str,
    contact_id: int | None,
    today: date,
    probability: int | None = None,
) -> tuple[dict, dict | None]:
    """Applies R2 steps 1 to 4 and returns the deal's new values, plus the
    contact who just became a customer, if any. Placing the deal in its new
    column (step 5) is left to the caller."""
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id,
            from_stage=from_stage,
            to_stage=to_stage,
            changed_at=clock.stamp(),
        )
    )
    values: dict = {
        "stage": to_stage,
        "probability": stages.USUAL_PROBABILITY[to_stage] if probability is None else probability,
    }
    if to_stage in stages.CLOSED_STAGES:
        values["close_date"] = today
    new_customer = None
    if to_stage == "won" and contact_id is not None:
        new_customer = _make_customer(conn, contact_id)
    return values, new_customer


def _make_customer(conn: Connection, contact_id: int) -> dict | None:
    """Sets the contact's status to customer; returns them if it changed."""
    row = conn.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.status).where(contacts.c.id == contact_id)
    ).first()
    if row is None or row.status == "customer":
        return None
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status="customer", updated_at=clock.stamp())
    )
    return {"id": row.id, "name": row.name}


# Writing


def _check(conn: Connection, body: DealIn) -> dict:
    check = Checker()
    values = {
        "name": clean(body.name),
        "organization_id": body.organization_id,
        "contact_id": body.contact_id,
        "stage": body.stage,
        "value_cents": body.value_cents,
        "probability": body.probability,
        "close_date": body.close_date,
    }
    if not values["name"]:
        check.add("name", "required")
    if not values["stage"]:
        check.add("stage", "required")
    elif values["stage"] not in stages.STAGES:
        check.add("stage", "invalid")
    if values["value_cents"] is None:
        check.add("value_cents", "required")
    elif not 0 <= values["value_cents"] <= MAX_AMOUNT_CENTS:
        check.add("value_cents", "invalid_amount")
    if values["probability"] is not None and not 0 <= values["probability"] <= 100:
        check.add("probability", "out_of_range")
    for field, table in (("organization_id", organizations), ("contact_id", contacts)):
        record_id = values[field]
        if (
            record_id is not None
            and conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is None
        ):
            check.add(field, "not_found")
    check.raise_if_any()
    return values


def _today(sent: date | None) -> date:
    """The frontend's today (concern 5), never later than the backend's: the
    dashboard counts closes up to the backend's today, so a later close date
    would count in no figure (R2b)."""
    today = clock.today()
    return min(sent, today) if sent else today


def _check_closed_date(stage: str, close_date: date | None, today: date) -> None:
    """R2b: a Won or Lost deal has a close date, and it isn't after today, so
    it always counts in the figures of the day it closed."""
    if stage not in stages.CLOSED_STAGES:
        return
    check = Checker()
    if close_date is None:
        check.add("close_date", "required")
    elif close_date > today:
        check.add("close_date", "future_close_date")
    check.raise_if_any()


def _with_customer(deal: dict, customer: dict | None) -> dict:
    return {**deal, "new_customer": customer}


@router.get("/deals")
def all_deals(conn: Conn):
    return list_deals(conn)


@router.post("/deals", status_code=201)
def create_deal(body: DealIn, conn: Conn):
    values = _check(conn, body)
    today = _today(body.today)
    stage = values["stage"]
    if values["probability"] is None:
        values["probability"] = stages.USUAL_PROBABILITY[stage]
    # A deal created straight as Won or Lost closes today unless a date is given.
    if stage in stages.CLOSED_STAGES and values["close_date"] is None:
        values["close_date"] = today
    _check_closed_date(stage, values["close_date"], today)
    customer = None
    if stage == "won" and values["contact_id"] is not None:
        customer = _make_customer(conn, values["contact_id"])

    stamp = clock.stamp()
    # A new deal goes to the top of its column.
    conn.execute(update(deals).where(deals.c.stage == stage).values(position=deals.c.position + 1))
    deal_id = conn.execute(
        insert(deals)
        .values(**values, position=0, created_at=stamp, updated_at=stamp)
        .returning(deals.c.id)
    ).scalar_one()
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=None, to_stage=stage, changed_at=stamp
        )
    )
    return _with_customer(get_deal(conn, deal_id), customer)


@router.get("/deals/{deal_id}")
def deal_detail(deal_id: RecordId, conn: Conn):
    return {**get_deal(conn, deal_id), "timeline": deal_timeline(conn, deal_id)}


@router.put("/deals/{deal_id}")
def update_deal(deal_id: RecordId, body: DealIn, conn: Conn):
    current = get_deal(conn, deal_id)
    values = _check(conn, body)
    today = _today(body.today)
    customer = None
    if values["stage"] != current["stage"]:
        # Concern 12: the same rules as a drag; a probability sent with the
        # stage change is the one the user chose in the form.
        changed, customer = apply_stage_change(
            conn,
            deal_id,
            current["stage"],
            values["stage"],
            values["contact_id"],
            today,
            probability=values["probability"],
        )
        values.update(changed)
    else:
        if values["probability"] is None:
            # R3: a save that doesn't change the stage keeps the probability.
            values["probability"] = current["probability"]
        _check_closed_date(values["stage"], values["close_date"], today)

    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(**values, updated_at=clock.stamp())
    )
    if values["stage"] != current["stage"]:
        # R2 step 5: a form change puts the deal at the top of its new column.
        _write_positions(conn, _column(conn, current["stage"], without=deal_id))
        _write_positions(conn, [deal_id, *_column(conn, values["stage"], without=deal_id)])
    return _with_customer(get_deal(conn, deal_id), customer)


@router.post("/deals/{deal_id}/move")
def move_deal(deal_id: RecordId, body: MoveIn, conn: Conn):
    """Drag and drop: the stage change (R2) and the new order (R8) in one go.

    Returns every deal whose stage or position changed, and the contact who
    became a customer, if any.
    """
    current = get_deal(conn, deal_id)
    if body.stage not in stages.STAGES:
        check = Checker()
        check.add("stage", "invalid")
        check.raise_if_any()
    from_stage, to_stage = current["stage"], body.stage
    columns = {from_stage, to_stage}
    before = {
        row.id: (row.stage, row.position)
        for row in conn.execute(
            select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.stage.in_(columns))
        )
    }

    customer = None
    if to_stage != from_stage:
        changed, customer = apply_stage_change(
            conn,
            deal_id,
            from_stage,
            to_stage,
            current["contact_id"],
            _today(body.today),
        )
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**changed, updated_at=clock.stamp())
        )
        _write_positions(conn, _column(conn, from_stage, without=deal_id))

    target = _column(conn, to_stage, without=deal_id)
    index = max(0, min(body.index, len(target)))
    target.insert(index, deal_id)
    _write_positions(conn, target)

    after = {
        row.id: (row.stage, row.position)
        for row in conn.execute(
            select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.stage.in_(columns))
        )
    }
    moved = [i for i, place in after.items() if before.get(i) != place]
    if to_stage != from_stage and deal_id not in moved:
        moved.append(deal_id)
    return {"deals": list_deals(conn, deals.c.id.in_(moved)), "new_customer": customer}


# Deleting


def delete_deals(conn: Connection, deal_ids: list[int]) -> None:
    """Deletes deals with their activities and stage history, and closes the
    gaps they leave in their columns."""
    if not deal_ids:
        return
    columns = set(conn.execute(select(deals.c.stage).where(deals.c.id.in_(deal_ids))).scalars())
    remove_activity_links(conn, [], deal_ids)
    conn.execute(delete(stage_changes).where(stage_changes.c.deal_id.in_(deal_ids)))
    conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))
    for stage in columns:
        _write_positions(conn, _column(conn, stage))


def close_column_gaps(conn: Connection) -> None:
    """Renumbers every column 0..n-1, after deals left or joined in bulk."""
    for stage in stages.STAGES:
        _write_positions(conn, _column(conn, stage))


@router.get("/deals/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: RecordId, conn: Conn):
    deal = get_deal(conn, deal_id)
    return {
        "name": deal["name"],
        "activities": len(activities_removed_with(conn, [], [deal_id])),
    }


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: RecordId, conn: Conn):
    get_deal(conn, deal_id)
    delete_deals(conn, [deal_id])
