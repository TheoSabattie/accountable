"""Organizations: models, list with counts, create, detail, update and delete
(modes `all` and `keep`, concern 9)."""

from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Connection, case, delete, func, insert, select, update

from accountable import clock
from accountable.crm.activities import activities_removed_with, remove_activity_links
from accountable.crm.contacts import list_contacts
from accountable.crm.deals import close_column_gaps, delete_deals, list_deals
from accountable.crm.stages import OPEN_STAGES
from accountable.crm.tables import contacts, deals, organizations
from accountable.db import Conn
from accountable.errors import Checker, RecordId, clean

router = APIRouter()


class OrganizationIn(BaseModel):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


def list_organizations(conn: Connection, *where) -> list[dict]:
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    is_open = deals.c.stage.in_(OPEN_STAGES)
    deal_counts = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(case((is_open, 1), else_=0)).label("open_n"),
            func.sum(case((is_open, deals.c.value_cents), else_=0)).label("open_value"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(deal_counts.c.n, 0).label("deal_count"),
            func.coalesce(deal_counts.c.open_n, 0).label("open_deal_count"),
            func.coalesce(deal_counts.c.open_value, 0).label("open_pipeline_cents"),
        )
        .select_from(
            organizations.outerjoin(
                contact_counts, contact_counts.c.organization_id == organizations.c.id
            ).outerjoin(deal_counts, deal_counts.c.organization_id == organizations.c.id)
        )
        .where(*where)
        .order_by(organizations.c.name, organizations.c.id)
    )
    return [
        {
            "id": row.id,
            "name": row.name,
            "website": row.website,
            "industry": row.industry,
            "notes": row.notes,
            "contact_count": row.contact_count,
            "deal_count": row.deal_count,
            "open_deal_count": row.open_deal_count,
            "open_pipeline_cents": row.open_pipeline_cents,
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }
        for row in conn.execute(query)
    ]


def get_organization(conn: Connection, organization_id: int) -> dict:
    found = list_organizations(conn, organizations.c.id == organization_id)
    if not found:
        raise HTTPException(status_code=404)
    return found[0]


def _check(body: OrganizationIn) -> dict:
    check = Checker()
    values = {
        "name": clean(body.name),
        "website": clean(body.website),
        "industry": clean(body.industry),
        "notes": clean(body.notes),
    }
    if not values["name"]:
        check.add("name", "required")
    check.raise_if_any()
    return values


@router.get("/organizations")
def all_organizations(conn: Conn):
    return list_organizations(conn)


@router.post("/organizations", status_code=201)
def create_organization(body: OrganizationIn, conn: Conn):
    values = _check(body)
    stamp = clock.stamp()
    new_id = conn.execute(
        insert(organizations)
        .values(**values, created_at=stamp, updated_at=stamp)
        .returning(organizations.c.id)
    ).scalar_one()
    return get_organization(conn, new_id)


@router.get("/organizations/{organization_id}")
def organization_detail(organization_id: RecordId, conn: Conn):
    return {
        **get_organization(conn, organization_id),
        "contacts": list_contacts(conn, contacts.c.organization_id == organization_id),
        "deals": list_deals(conn, deals.c.organization_id == organization_id),
    }


@router.put("/organizations/{organization_id}")
def update_organization(organization_id: RecordId, body: OrganizationIn, conn: Conn):
    get_organization(conn, organization_id)
    values = _check(body)
    conn.execute(
        update(organizations)
        .where(organizations.c.id == organization_id)
        .values(**values, updated_at=clock.stamp())
    )
    return get_organization(conn, organization_id)


# Deleting. The counts and the delete use the same queries.


def _linked(conn: Connection, organization_id: int) -> tuple[list[int], list[int]]:
    contact_ids = list(
        conn.execute(
            select(contacts.c.id).where(contacts.c.organization_id == organization_id)
        ).scalars()
    )
    deal_ids = list(
        conn.execute(select(deals.c.id).where(deals.c.organization_id == organization_id)).scalars()
    )
    return contact_ids, deal_ids


def _deals_elsewhere_losing_contact(
    conn: Connection, organization_id: int, contact_ids: list[int]
) -> list[dict]:
    """Deals at other organizations (or none) whose main contact would be deleted."""
    return list_deals(
        conn,
        deals.c.contact_id.in_(contact_ids),
        (deals.c.organization_id != organization_id) | deals.c.organization_id.is_(None),
    )


@router.get("/organizations/{organization_id}/delete-impact")
def organization_delete_impact(organization_id: RecordId, conn: Conn):
    organization = get_organization(conn, organization_id)
    contact_ids, deal_ids = _linked(conn, organization_id)
    return {
        "name": organization["name"],
        "contacts": len(contact_ids),
        "deals": len(deal_ids),
        "activities": len(
            activities_removed_with(conn, contact_ids, deal_ids, keep_on_contacts=True)
        ),
        "deals_kept_without_contact": [
            {"id": d["id"], "name": d["name"]}
            for d in _deals_elsewhere_losing_contact(conn, organization_id, contact_ids)
        ],
    }


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(
    organization_id: RecordId, conn: Conn, mode: Literal["all", "keep"] | None = None
):
    get_organization(conn, organization_id)
    contact_ids, deal_ids = _linked(conn, organization_id)
    if (contact_ids or deal_ids) and mode is None:
        check = Checker()
        check.add("mode", "required")
        check.raise_if_any()

    if mode == "all":
        # Concern 9: deals elsewhere are never deleted this way; they lose
        # their main contact if it is deleted.
        conn.execute(
            update(deals)
            .where(deals.c.contact_id.in_(contact_ids), deals.c.id.not_in(deal_ids))
            .values(contact_id=None)
        )
        remove_activity_links(conn, contact_ids, deal_ids, keep_on_contacts=True)
        delete_deals(conn, deal_ids)
        conn.execute(delete(contacts).where(contacts.c.id.in_(contact_ids)))
    else:
        conn.execute(
            update(contacts)
            .where(contacts.c.organization_id == organization_id)
            .values(organization_id=None)
        )
        conn.execute(
            update(deals)
            .where(deals.c.organization_id == organization_id)
            .values(organization_id=None)
        )
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    close_column_gaps(conn)
