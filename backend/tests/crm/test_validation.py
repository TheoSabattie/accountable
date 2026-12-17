import pytest


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/api/organizations", {"name": "Acme"}),
        ("/api/contacts", {"name": "Jane"}),
        ("/api/deals", {"name": "Deal", "stage": "new", "value_cents": 0}),
    ],
)
def test_saves_with_only_required_fields(client, path, body):
    assert client.post(path, json=body).status_code == 201


def test_activity_saves_with_only_required_fields(client, make):
    contact = make.contact()
    response = client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Hi",
            "occurred_at": "2026-12-10T10:00:00Z",
            "contact_id": contact["id"],
        },
    )
    assert response.status_code == 201


@pytest.mark.parametrize("path", ["/api/organizations", "/api/contacts"])
def test_missing_or_blank_name_is_required(client, path):
    for body in ({}, {"name": "   "}):
        response = client.post(path, json=body)
        assert response.status_code == 422
        assert response.json() == {"errors": {"name": "required"}}


def test_deal_required_fields(client):
    response = client.post("/api/deals", json={})
    assert response.status_code == 422
    assert response.json()["errors"] == {
        "name": "required",
        "stage": "required",
        "value_cents": "required",
    }


def test_bad_email(client):
    response = client.post("/api/contacts", json={"name": "Jane", "email": "jane-at-example"})
    assert response.json() == {"errors": {"email": "invalid_email"}}


def test_negative_value_and_probability_out_of_range(client):
    body = {"name": "Deal", "stage": "new", "value_cents": -1, "probability": 101}
    errors = client.post("/api/deals", json=body).json()["errors"]
    assert errors == {"value_cents": "invalid_amount", "probability": "out_of_range"}
    body = {"name": "Deal", "stage": "new", "value_cents": 1, "probability": -1}
    assert client.post("/api/deals", json=body).json()["errors"] == {"probability": "out_of_range"}


def test_activity_needs_a_contact_or_a_deal(client):
    response = client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Hi",
            "occurred_at": "2026-12-10T10:00:00Z",
        },
    )
    assert response.status_code == 422
    assert response.json()["errors"] == {"link": "missing_link"}


def test_activity_required_fields(client, make):
    contact = make.contact()
    errors = client.post("/api/activities", json={"contact_id": contact["id"]}).json()["errors"]
    assert errors == {
        "type": "required",
        "description": "required",
        "occurred_at": "required",
    }


def test_wrong_types_get_codes_not_text(client):
    response = client.post("/api/deals", json={"name": "D", "stage": "new", "value_cents": "lots"})
    assert response.status_code == 422
    assert response.json() == {"errors": {"value_cents": "invalid_number"}}


def test_a_huge_amount_is_a_field_error_not_a_crash(client):
    response = client.post(
        "/api/deals", json={"name": "Big", "stage": "new", "value_cents": 10**19}
    )
    assert response.status_code == 422
    assert response.json() == {"errors": {"value_cents": "invalid_amount"}}


def test_a_huge_id_is_a_field_error_not_a_crash(client):
    response = client.post(
        "/api/deals",
        json={"name": "Big", "stage": "new", "value_cents": 1, "contact_id": 10**19},
    )
    assert response.status_code == 422
    assert response.json() == {"errors": {"contact_id": "invalid"}}
    for path in ("/api/deals/", "/api/contacts/", "/api/organizations/"):
        assert client.get(f"{path}{10**19}").status_code == 422
