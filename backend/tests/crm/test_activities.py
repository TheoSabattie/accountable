def test_activity_on_a_deal_takes_the_main_contact(client, make):
    """R6."""
    jane = make.contact("Jane")
    deal = make.deal(contact_id=jane["id"])
    activity = make.activity(deal_id=deal["id"])
    assert activity["contact_id"] == jane["id"]
    assert activity["deal_name"] == deal["name"]


def test_activity_keeps_its_contact_when_the_main_contact_changes(client, make):
    """Concern 8."""
    jane, bob = make.contact("Jane"), make.contact("Bob")
    deal = make.deal(contact_id=jane["id"])
    activity = make.activity(deal_id=deal["id"])
    body = {
        "name": deal["name"],
        "stage": "new",
        "value_cents": 1,
        "contact_id": bob["id"],
    }
    client.put(f"/api/deals/{deal['id']}", json=body)
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"][0]["contact_id"] == jane["id"]
    assert activity["contact_id"] == jane["id"]


def test_activity_on_a_deal_with_no_main_contact(make):
    deal = make.deal()
    assert make.activity(deal_id=deal["id"])["contact_id"] is None


def test_mark_done_edit_and_delete(client, make):
    jane = make.contact("Jane")
    activity = make.activity(contact_id=jane["id"], follow_up_date="2026-12-20")
    assert activity["follow_up_done"] is False

    done = client.put(f"/api/activities/{activity['id']}", json={"follow_up_done": True}).json()
    assert done["follow_up_done"] is True
    assert done["description"] == activity["description"]

    edited = client.put(
        f"/api/activities/{activity['id']}",
        json={
            "type": "email",
            "description": "Sent the quote",
            "occurred_at": "2026-12-11T08:00:00+01:00",
        },
    ).json()
    assert edited["type"] == "email"
    assert edited["description"] == "Sent the quote"
    assert edited["occurred_at"] == "2026-12-11T07:00:00Z"
    assert edited["contact_id"] == jane["id"]

    bad = client.put(f"/api/activities/{activity['id']}", json={"description": " "})
    assert bad.json() == {"errors": {"description": "required"}}

    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/contacts/{jane['id']}").json()["timeline"] == []


def test_removing_the_follow_up_date_clears_done(client, make):
    jane = make.contact("Jane")
    activity = make.activity(
        contact_id=jane["id"], follow_up_date="2026-12-20", follow_up_done=True
    )
    cleared = client.put(f"/api/activities/{activity['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None and cleared["follow_up_done"] is False


def test_done_without_a_follow_up_date_is_not_kept(make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], follow_up_done=True)
    assert activity["follow_up_done"] is False
