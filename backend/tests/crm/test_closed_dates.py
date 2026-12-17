"""R2b: a Won or Lost deal always has a close date, never after today, so it
always counts in the figures (third review)."""

import pytest


def put(client, deal, **changes):
    body = {
        "name": deal["name"],
        "stage": deal["stage"],
        "value_cents": deal["value_cents"],
        "close_date": deal["close_date"],
        **changes,
    }
    return client.put(f"/api/deals/{deal['id']}", json=body)


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_clearing_the_close_date_of_a_closed_deal_is_refused(client, make, stage):
    deal = make.deal(stage=stage)
    response = put(client, deal, close_date=None)
    assert response.status_code == 422
    assert response.json() == {"errors": {"close_date": "required"}}
    assert client.get(f"/api/deals/{deal['id']}").json()["close_date"] == deal["close_date"]


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_a_future_close_date_on_a_closed_deal_is_refused(client, make, stage):
    response = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "stage": stage,
            "value_cents": 100,
            "close_date": "2026-12-16",
        },
    )
    assert response.status_code == 422
    assert response.json() == {"errors": {"close_date": "future_close_date"}}

    deal = make.deal(stage=stage)
    assert put(client, deal, close_date="2027-01-05").status_code == 422


def test_a_closed_deal_can_take_an_earlier_close_date(client, make):
    deal = make.deal(stage="won")
    response = put(client, deal, close_date="2026-11-02")
    assert response.status_code == 200
    assert response.json()["close_date"] == "2026-11-02"


def test_an_open_deal_may_have_no_or_a_future_close_date(client, make):
    deal = make.deal(stage="proposal", close_date="2027-03-01")
    assert put(client, deal, close_date=None).status_code == 200


def test_the_frontend_today_is_the_limit(client, make):
    """The computer's local date, sent by the frontend, decides what "future" is."""
    response = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "stage": "won",
            "value_cents": 100,
            "close_date": "2026-12-14",
            "today": "2026-12-14",
        },
    )
    assert response.status_code == 201
    response = client.post(
        "/api/deals",
        json={
            "name": "Deal 2",
            "stage": "won",
            "value_cents": 100,
            "close_date": "2026-12-15",
            "today": "2026-12-14",
        },
    )
    assert response.json() == {"errors": {"close_date": "future_close_date"}}


def test_a_frontend_today_after_the_backend_today_is_not_trusted(client, make):
    """A close date after the backend's today would count in no dashboard figure."""
    response = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "stage": "won",
            "value_cents": 100,
            "close_date": "2026-12-16",
            "today": "2026-12-16",
        },
    )
    assert response.json() == {"errors": {"close_date": "future_close_date"}}
    deal = make.deal(stage="proposal")
    moved = client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": "won", "index": 0, "today": "2026-12-16"},
    )
    assert moved.status_code == 200
    assert client.get(f"/api/deals/{deal['id']}").json()["close_date"] == "2026-12-15"
    assert client.get("/api/dashboard").json()["hero"]["won_12m_count"] == 1
