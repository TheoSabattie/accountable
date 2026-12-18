"""Section 5, concerns 9 and 10. Each test checks every remaining row."""

from sqlalchemy import select

from accountable import db
from accountable.crm.tables import (
    activities,
    contacts,
    deals,
    organizations,
    stage_changes,
)


def rows(table, *columns):
    with db.get_engine().connect() as conn:
        cols = [table.c[c] for c in columns] if columns else [table.c.id]
        return sorted(tuple(r) for r in conn.execute(select(*cols)))


def names(table):
    return sorted(r[0] for r in rows(table, "name"))


def activity_links():
    """{description: (contact_id, deal_id)} for every activity left."""
    return {r[0]: (r[1], r[2]) for r in rows(activities, "description", "contact_id", "deal_id")}


def world(make):
    """Two organizations with records linked across them.

    Acme: contacts Ann and Abe; deals Acme deal (main contact Ann) and Acme
    other (no contact).
    Beta: contact Bea; deal Beta deal whose main contact is Ann (from Acme).
    """
    acme = make.organization("Acme")
    beta = make.organization("Beta")
    ann = make.contact("Ann", organization_id=acme["id"])
    abe = make.contact("Abe", organization_id=acme["id"])
    bea = make.contact("Bea", organization_id=beta["id"])
    acme_deal = make.deal("Acme deal", organization_id=acme["id"], contact_id=ann["id"])
    acme_other = make.deal("Acme other", organization_id=acme["id"])
    beta_deal = make.deal("Beta deal", organization_id=beta["id"], contact_id=ann["id"])
    make.activity("ann only", contact_id=ann["id"])
    make.activity("abe only", contact_id=abe["id"])
    make.activity("bea only", contact_id=bea["id"])
    make.activity("on acme deal", deal_id=acme_deal["id"])  # also linked to Ann (R6)
    make.activity("on acme other", deal_id=acme_other["id"])
    make.activity("on beta deal", deal_id=beta_deal["id"])  # also linked to Ann (R6)
    return {
        "acme": acme,
        "beta": beta,
        "ann": ann,
        "abe": abe,
        "bea": bea,
        "acme_deal": acme_deal,
        "acme_other": acme_other,
        "beta_deal": beta_deal,
    }


def test_organization_with_nothing_linked(client, make):
    org = make.organization("Lonely")
    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {
        "name": "Lonely",
        "contacts": 0,
        "deals": 0,
        "activities": 0,
        "deals_kept_without_contact": [],
    }
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert names(organizations) == []


def test_organization_with_links_needs_a_mode(client, make):
    w = world(make)
    response = client.delete(f"/api/organizations/{w['acme']['id']}")
    assert response.status_code == 422
    assert response.json() == {"errors": {"mode": "required"}}


def test_organization_mode_all(client, make):
    w = world(make)
    impact = client.get(f"/api/organizations/{w['acme']['id']}/delete-impact").json()
    assert impact["contacts"] == 2 and impact["deals"] == 2
    assert impact["deals_kept_without_contact"] == [
        {"id": w["beta_deal"]["id"], "name": "Beta deal"}
    ]

    assert client.delete(f"/api/organizations/{w['acme']['id']}?mode=all").status_code == 204

    assert names(organizations) == ["Beta"]
    assert names(contacts) == ["Bea"]
    # Beta's deal is kept with no main contact (concern 9).
    assert rows(deals, "name", "contact_id", "organization_id") == [
        ("Beta deal", None, w["beta"]["id"])
    ]
    # The Beta deal's activity stays, minus its link to Ann.
    assert activity_links() == {
        "bea only": (w["bea"]["id"], None),
        "on beta deal": (None, w["beta_deal"]["id"]),
    }
    assert impact["activities"] == 4
    assert {r[0] for r in rows(stage_changes, "deal_id")} == {w["beta_deal"]["id"]}


def test_organization_mode_all_keeps_activities_on_kept_contacts(client, make):
    """Concern 9: an activity on one of the organization's deals that is also
    linked to a contact elsewhere stays on that contact."""
    acme = make.organization("Acme")
    beta = make.organization("Beta")
    bea = make.contact("Bea", organization_id=beta["id"])
    acme_deal = make.deal("Acme deal", organization_id=acme["id"], contact_id=bea["id"])
    make.activity("on acme deal", deal_id=acme_deal["id"])  # also linked to Bea (R6)
    make.activity(
        "acme deal only",
        deal_id=make.deal("Acme bare", organization_id=acme["id"])["id"],
    )

    impact = client.get(f"/api/organizations/{acme['id']}/delete-impact").json()
    assert impact["activities"] == 1
    assert client.delete(f"/api/organizations/{acme['id']}?mode=all").status_code == 204

    assert names(deals) == []
    assert activity_links() == {"on acme deal": (bea["id"], None)}


def test_organization_mode_keep(client, make):
    w = world(make)
    before = activity_links()
    assert client.delete(f"/api/organizations/{w['acme']['id']}?mode=keep").status_code == 204
    assert names(organizations) == ["Beta"]
    assert rows(contacts, "name", "organization_id") == [
        ("Abe", None),
        ("Ann", None),
        ("Bea", w["beta"]["id"]),
    ]
    assert rows(deals, "name", "organization_id") == [
        ("Acme deal", None),
        ("Acme other", None),
        ("Beta deal", w["beta"]["id"]),
    ]
    assert activity_links() == before


def test_contact_needs_a_choice_when_main_contact(client, make):
    w = world(make)
    response = client.delete(f"/api/contacts/{w['ann']['id']}")
    assert response.json() == {"errors": {"deals": "required"}}
    # No deals: no choice needed.
    assert client.delete(f"/api/contacts/{w['abe']['id']}").status_code == 204
    assert "abe only" not in activity_links()


def test_contact_deals_delete(client, make):
    w = world(make)
    impact = client.get(f"/api/contacts/{w['ann']['id']}/delete-impact").json()
    assert impact == {
        "name": "Ann",
        "deals": 2,
        "activities": 1,
        "activities_with_deals": 3,
    }

    assert client.delete(f"/api/contacts/{w['ann']['id']}?deals=delete").status_code == 204
    assert names(contacts) == ["Abe", "Bea"]
    assert names(deals) == ["Acme other"]
    assert activity_links() == {
        "abe only": (w["abe"]["id"], None),
        "bea only": (w["bea"]["id"], None),
        "on acme other": (None, w["acme_other"]["id"]),
    }
    assert {r[0] for r in rows(stage_changes, "deal_id")} == {w["acme_other"]["id"]}


def test_contact_deals_keep(client, make):
    """Concern 10: an activity on the contact and a kept deal stays on the deal."""
    w = world(make)
    assert client.delete(f"/api/contacts/{w['ann']['id']}?deals=keep").status_code == 204
    assert rows(deals, "name", "contact_id") == [
        ("Acme deal", None),
        ("Acme other", None),
        ("Beta deal", None),
    ]
    links = activity_links()
    assert "ann only" not in links
    assert links["on acme deal"] == (None, w["acme_deal"]["id"])
    assert links["on beta deal"] == (None, w["beta_deal"]["id"])
    assert len(links) == 5


def test_deal_delete_removes_activities_and_history(client, make):
    w = world(make)
    impact = client.get(f"/api/deals/{w['acme_deal']['id']}/delete-impact").json()
    assert impact == {"name": "Acme deal", "activities": 1}
    assert client.delete(f"/api/deals/{w['acme_deal']['id']}").status_code == 204
    assert names(deals) == ["Acme other", "Beta deal"]
    # Logged on the deal, so deleted even though it is linked to Ann too.
    assert "on acme deal" not in activity_links()
    assert w["acme_deal"]["id"] not in {r[0] for r in rows(stage_changes, "deal_id")}
    assert names(contacts) == ["Abe", "Ann", "Bea"]


def test_impact_counts_match_what_is_deleted(client, make):
    def count():
        return len(rows(activities))

    w = world(make)
    total = count()
    expected = client.get(f"/api/organizations/{w['acme']['id']}/delete-impact").json()[
        "activities"
    ]
    client.delete(f"/api/organizations/{w['acme']['id']}?mode=all")
    assert total - count() == expected

    w = world(make)
    total = count()
    expected = client.get(f"/api/contacts/{w['ann']['id']}/delete-impact").json()[
        "activities_with_deals"
    ]
    client.delete(f"/api/contacts/{w['ann']['id']}?deals=delete")
    assert total - count() == expected
