"""Contacts: models, list, create, detail with timeline, update and delete
(concerns 9 and 10)."""

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import Connection, delete, insert, select, update

from accountable import clock
from accountable.crm.activities import activities_removed_with, remove_activity_links
from accountable.crm.deals import delete_deals, list_deals
from accountable.crm.stages import STATUSES
from accountable.crm.tables import contacts, deals, organizations
from accountable.crm.timeline import contact_timeline
from accountable.db import Conn
from accountable.errors import Checker, RecordId, clean, plausible_email

router = APIRouter()


class ContactIn(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: RecordId | None = None
    status: str | None = None


def contact_select():
    return select(contacts, organizations.c.name.label("organization_name")).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )


def contact_out(row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "organization_id": row.organization_id,
        "organization_name": row.organization_name,
        "status": row.status,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def list_contacts(conn: Connection, *where) -> list[dict]:
    query = contact_select().where(*where).order_by(contacts.c.name, contacts.c.id)
    return [contact_out(row) for row in conn.execute(query)]


def get_contact(conn: Connection, contact_id: int) -> dict:
    found = list_contacts(conn, contacts.c.id == contact_id)
    if not found:
        raise HTTPException(status_code=404)
    return found[0]


def _check(conn: Connection, body: ContactIn) -> dict:
    check = Checker()
    values = {
        "name": clean(body.name),
        "email": clean(body.email),
        "phone": clean(body.phone),
        "job_title": clean(body.job_title),
        "organization_id": body.organization_id,
        "status": body.status or "lead",
    }
    if not values["name"]:
        check.add("name", "required")
    if values["email"] and not plausible_email(values["email"]):
        check.add("email", "invalid_email")
    if values["status"] not in STATUSES:
        check.add("status", "invalid")
    if (
        values["organization_id"] is not None
        and conn.execute(
            select(organizations.c.id).where(organizations.c.id == values["organization_id"])
        ).first()
        is None
    ):
        check.add("organization_id", "not_found")
    check.raise_if_any()
    return values


@router.get("/contacts")
def all_contacts(conn: Conn, status: str | None = None):
    if status:
        return list_contacts(conn, contacts.c.status == status)
    return list_contacts(conn)


@router.post("/contacts", status_code=201)
def create_contact(body: ContactIn, conn: Conn):
    values = _check(conn, body)
    stamp = clock.stamp()
    new_id = conn.execute(
        insert(contacts)
        .values(**values, created_at=stamp, updated_at=stamp)
        .returning(contacts.c.id)
    ).scalar_one()
    return get_contact(conn, new_id)


@router.get("/contacts/{contact_id}")
def contact_detail(contact_id: RecordId, conn: Conn):
    contact = get_contact(conn, contact_id)
    return {
        **contact,
        "deals": list_deals(conn, deals.c.contact_id == contact_id),
        "timeline": contact_timeline(conn, contact_id),
    }


@router.put("/contacts/{contact_id}")
def update_contact(contact_id: RecordId, body: ContactIn, conn: Conn):
    get_contact(conn, contact_id)
    values = _check(conn, body)
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(**values, updated_at=clock.stamp())
    )
    return get_contact(conn, contact_id)


# Deleting. The counts and the delete use the same queries.


def _main_deal_ids(conn: Connection, contact_ids: list[int]) -> list[int]:
    return list(
        conn.execute(select(deals.c.id).where(deals.c.contact_id.in_(contact_ids))).scalars()
    )


@router.get("/contacts/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: RecordId, conn: Conn):
    contact = get_contact(conn, contact_id)
    deal_ids = _main_deal_ids(conn, [contact_id])
    return {
        "name": contact["name"],
        "deals": len(deal_ids),
        # Deleted whatever is chosen: the activities linked only to them.
        "activities": len(activities_removed_with(conn, [contact_id], [])),
        # Deleted when their deals are deleted too.
        "activities_with_deals": len(activities_removed_with(conn, [contact_id], deal_ids)),
    }


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(
    contact_id: RecordId,
    conn: Conn,
    deals_mode: Annotated[Literal["delete", "keep"] | None, Query(alias="deals")] = None,
):
    get_contact(conn, contact_id)
    deal_ids = _main_deal_ids(conn, [contact_id])
    if deal_ids and deals_mode is None:
        check = Checker()
        check.add("deals", "required")
        check.raise_if_any()
    if deals_mode == "delete":
        remove_activity_links(conn, [contact_id], deal_ids)
        delete_deals(conn, deal_ids)
    else:
        conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None))
        remove_activity_links(conn, [contact_id], [])
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
