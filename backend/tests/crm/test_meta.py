def test_meta_lists_stages_statuses_types_and_today(client):
    meta = client.get("/api/meta").json()
    assert [(s["code"], s["probability"], s["open"]) for s in meta["stages"]] == [
        ("new", 5, True),
        ("qualified", 20, True),
        ("proposal", 40, True),
        ("negotiation", 70, True),
        ("won", 100, False),
        ("lost", 0, False),
    ]
    assert meta["statuses"] == ["lead", "qualified", "customer"]
    assert meta["activity_types"] == ["note", "call", "email"]
    assert meta["today"] == "2026-12-15"
