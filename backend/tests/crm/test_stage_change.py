"""R2 for both the form (PUT) and the board (/move)."""

import pytest
from sqlalchemy import select

from accountable import db
from accountable.crm.tables import stage_changes


def history(deal_id):
    with db.get_engine().connect() as conn:
        rows = conn.execute(
            select(stage_changes.c.from_stage, stage_changes.c.to_stage)
            .where(stage_changes.c.deal_id == deal_id)
            .order_by(stage_changes.c.id)
        ).all()
    return [tuple(r) for r in rows]


def form_change(client, deal, stage, **extra):
    body = {
        "name": deal["name"],
        "stage": stage,
        "value_cents": deal["value_cents"],
        "contact_id": deal["contact_id"],
        "organization_id": deal["organization_id"],
        "close_date": deal["close_date"],
        **extra,
    }
    response = client.put(f"/api/deals/{deal['id']}", json=body)
    assert response.status_code == 200, response.json()
    return response.json()


def drag_change(client, deal, stage, **extra):
    response = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": 0, **extra}
    )
    assert response.status_code == 200, response.json()
    return next(d for d in response.json()["deals"] if d["id"] == deal["id"])


CHANGE = [form_change, drag_change]


def test_creation_writes_a_row_with_no_from_stage(make):
    deal = make.deal(stage="qualified")
    assert history(deal["id"]) == [(None, "qualified")]


@pytest.mark.parametrize("change", CHANGE)
def test_stage_change_row_and_usual_probability(client, make, change):
    deal = make.deal(stage="new", probability=12)
    moved = change(client, deal, "proposal")
    assert moved["stage"] == "proposal"
    assert moved["probability"] == 40
    assert history(deal["id"]) == [(None, "new"), ("new", "proposal")]


def test_probability_typed_in_the_same_form_save_is_kept(client, make):
    deal = make.deal(stage="new")
    moved = form_change(client, deal, "negotiation", probability=55)
    assert moved["probability"] == 55


@pytest.mark.parametrize("change", CHANGE)
def test_won_sets_close_date_today_and_main_contact_customer(client, make, change):
    jane = make.contact("Jane", status="qualified")
    deal = make.deal(stage="negotiation", contact_id=jane["id"], close_date="2027-02-01")
    moved = change(client, deal, "won", today="2026-12-14")
    assert moved["close_date"] == "2026-12-14"
    assert moved["probability"] == 100
    assert client.get(f"/api/contacts/{jane['id']}").json()["status"] == "customer"


def test_move_reports_the_new_customer_once(client, make):
    jane = make.contact("Jane")
    deal = make.deal(stage="negotiation", contact_id=jane["id"])
    response = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0}
    ).json()
    assert response["new_customer"] == {"id": jane["id"], "name": "Jane"}
    other = make.deal("Second", stage="negotiation", contact_id=jane["id"])
    response = client.post(
        f"/api/deals/{other['id']}/move", json={"stage": "won", "index": 0}
    ).json()
    assert response["new_customer"] is None


@pytest.mark.parametrize("change", CHANGE)
def test_today_defaults_to_the_backend_date(client, make, change):
    deal = make.deal(stage="proposal")
    assert change(client, deal, "lost")["close_date"] == "2026-12-15"


@pytest.mark.parametrize("change", CHANGE)
def test_lost_leaves_the_contact_alone(client, make, change):
    jane = make.contact("Jane", status="qualified")
    deal = make.deal(stage="proposal", contact_id=jane["id"])
    moved = change(client, deal, "lost")
    assert moved["probability"] == 0
    assert moved["close_date"] == "2026-12-15"
    assert client.get(f"/api/contacts/{jane['id']}").json()["status"] == "qualified"


@pytest.mark.parametrize("change", CHANGE)
def test_won_without_main_contact(client, make, change):
    deal = make.deal(stage="proposal")
    assert change(client, deal, "won")["stage"] == "won"


@pytest.mark.parametrize("change", CHANGE)
def test_moving_out_of_won_keeps_close_date_and_status(client, make, change):
    """Concern 11."""
    jane = make.contact("Jane")
    deal = make.deal(stage="negotiation", contact_id=jane["id"])
    won = change(client, deal, "won", today="2026-12-10")
    reopened = change(client, won, "negotiation")
    assert reopened["probability"] == 70
    assert reopened["close_date"] == "2026-12-10"
    assert client.get(f"/api/contacts/{jane['id']}").json()["status"] == "customer"
    assert history(deal["id"])[-1] == ("won", "negotiation")


def test_same_stage_move_writes_no_stage_change(client, make):
    deal = make.deal(stage="new")
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "index": 0})
    assert response.json()["deals"] == []
    assert history(deal["id"]) == [(None, "new")]
