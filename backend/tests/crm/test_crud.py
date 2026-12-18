from accountable import db


def test_organization_crud_and_list_fields(client, make):
    org = make.organization("Acme Corp", website="acme.com", industry="Software", notes="Big")
    assert org["contact_count"] == 0 and org["deal_count"] == 0
    contact = make.contact("Jane", organization_id=org["id"])
    make.deal("Open one", stage="proposal", value_cents=500_00, organization_id=org["id"])
    make.deal("Won one", stage="won", value_cents=900_00, organization_id=org["id"])
    make.contact("Other")

    [listed] = client.get("/api/organizations").json()
    assert listed["contact_count"] == 1
    assert listed["deal_count"] == 2
    assert listed["open_deal_count"] == 1
    assert listed["open_pipeline_cents"] == 500_00

    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["id"] for c in detail["contacts"]] == [contact["id"]]
    assert {d["name"] for d in detail["deals"]} == {"Open one", "Won one"}

    updated = client.put(
        f"/api/organizations/{org['id']}", json={"name": "Acme Inc", "website": ""}
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Acme Inc"
    assert updated.json()["website"] is None


def test_contact_crud_list_and_status_filter(client, make):
    org = make.organization("Acme")
    jane = make.contact(
        "Jane", email="jane@acme.com", organization_id=org["id"], status="qualified"
    )
    make.contact("Bob")
    assert jane["status"] == "qualified"
    assert jane["organization_name"] == "Acme"

    assert len(client.get("/api/contacts").json()) == 2
    leads = client.get("/api/contacts?status=lead").json()
    assert [c["name"] for c in leads] == ["Bob"]
    assert leads[0]["status"] == "lead"

    detail = client.get(f"/api/contacts/{jane['id']}").json()
    assert detail["deals"] == [] and detail["timeline"] == []

    updated = client.put(
        f"/api/contacts/{jane['id']}", json={"name": "Jane D", "status": "customer"}
    ).json()
    assert updated["name"] == "Jane D"
    assert updated["status"] == "customer"
    assert updated["organization_id"] is None


def test_deal_crud_and_list_fields(client, make, fake_clock):
    org = make.organization("Acme")
    jane = make.contact("Jane")
    deal = make.deal(
        "Website",
        stage="proposal",
        value_cents=12_500_00,
        organization_id=org["id"],
        contact_id=jane["id"],
        close_date="2026-12-01",
    )
    assert deal["probability"] == 40
    assert deal["organization_name"] == "Acme"
    assert deal["contact_name"] == "Jane"
    assert deal["expected_revenue_cents"] == 5_000_00
    assert deal["is_late"] is True

    listed = client.get("/api/deals").json()
    assert listed[0]["id"] == deal["id"]
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"] == []

    body = {
        "name": "Website v2",
        "stage": "proposal",
        "value_cents": 100_00,
        "probability": 40,
    }
    updated = client.put(f"/api/deals/{deal['id']}", json=body).json()
    assert updated["name"] == "Website v2"
    assert updated["close_date"] is None and updated["is_late"] is False


def test_unknown_ids_are_404(client):
    for path in ("/api/organizations/99", "/api/contacts/99", "/api/deals/99"):
        assert client.get(path).status_code == 404
        assert client.delete(path).status_code == 404
    assert client.put("/api/activities/99", json={}).status_code == 404
    assert client.post("/api/deals/99/move", json={"stage": "won", "index": 0}).status_code == 404


def test_unknown_linked_record_is_rejected(client):
    body = {"name": "D", "stage": "new", "value_cents": 1, "organization_id": 42}
    assert client.post("/api/deals", json=body).json()["errors"] == {"organization_id": "not_found"}


def test_changes_persist_across_a_new_engine(client, make):
    make.organization("Persisted")
    db.reset_engine()
    assert [o["name"] for o in client.get("/api/organizations").json()] == ["Persisted"]
