"""R9 and concern 8."""


def kinds(timeline):
    return [(e["kind"], e.get("description") or f"{e['from_stage']}->{e['to_stage']}") for e in timeline]


def move(client, deal, stage):
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": 0})


def test_deal_timeline_newest_first_without_creation_row(client, make):
    deal = make.deal(stage="new")
    make.activity("first", deal_id=deal["id"], occurred_at="2026-12-01T10:00:00Z")
    move(client, deal, "qualified")  # 2026-12-15T09:00:0x
    make.activity("last", deal_id=deal["id"], occurred_at="2026-12-15T12:00:00Z")
    make.activity("middle", deal_id=deal["id"], occurred_at="2026-12-05T10:00:00Z")

    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert kinds(timeline) == [
        ("activity", "last"),
        ("stage_change", "new->qualified"),
        ("activity", "middle"),
        ("activity", "first"),
    ]
    assert timeline[1]["deal_name"] == deal["name"]


def test_contact_timeline_adds_their_deals_without_duplicates(client, make):
    jane = make.contact("Jane")
    deal = make.deal("Jane's deal", contact_id=jane["id"])
    other = make.deal("Someone else's deal")
    make.activity("own", contact_id=jane["id"], occurred_at="2026-12-01T10:00:00Z")
    make.activity("logged on deal", deal_id=deal["id"], occurred_at="2026-12-02T10:00:00Z")
    make.activity("other deal", deal_id=other["id"], occurred_at="2026-12-03T10:00:00Z")
    move(client, deal, "proposal")
    move(client, other, "proposal")

    timeline = client.get(f"/api/contacts/{jane['id']}").json()["timeline"]
    assert kinds(timeline) == [
        ("stage_change", "new->proposal"),
        ("activity", "logged on deal"),
        ("activity", "own"),
    ]
    assert timeline[1]["deal_name"] == "Jane's deal"


def test_contact_timeline_follows_the_current_main_contact(client, make):
    jane, bob = make.contact("Jane"), make.contact("Bob")
    deal = make.deal("D", contact_id=jane["id"])
    make.activity("on deal, logged with Jane", deal_id=deal["id"])
    move(client, deal, "qualified")
    client.put(f"/api/deals/{deal['id']}", json={"name": "D", "stage": "qualified", "value_cents": 1, "contact_id": bob["id"]})

    jane_timeline = kinds(client.get(f"/api/contacts/{jane['id']}").json()["timeline"])
    bob_timeline = kinds(client.get(f"/api/contacts/{bob['id']}").json()["timeline"])
    # Jane keeps the activity linked to her, but not the deal's stage changes.
    assert jane_timeline == [("activity", "on deal, logged with Jane")]
    # Bob is now the main contact: he sees the deal's activity and stage changes.
    assert bob_timeline == [("stage_change", "new->qualified"), ("activity", "on deal, logged with Jane")]
