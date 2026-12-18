"""R3: a probability set by hand survives saves that don't change the stage."""


def test_hand_set_probability_survives_saves(client, make):
    deal = make.deal(stage="proposal", probability=55)
    assert deal["probability"] == 55
    base = {"name": "Renamed", "stage": "proposal", "value_cents": 2_000_00}
    # The form sends the probability back as it is.
    assert (
        client.put(f"/api/deals/{deal['id']}", json={**base, "probability": 55}).json()[
            "probability"
        ]
        == 55
    )
    # A client that leaves it out keeps it too.
    assert client.put(f"/api/deals/{deal['id']}", json=base).json()["probability"] == 55


def test_hand_set_probability_is_replaced_by_a_stage_change(client, make):
    deal = make.deal(stage="proposal", probability=55)
    body = {
        "name": deal["name"],
        "stage": "negotiation",
        "value_cents": deal["value_cents"],
    }
    assert client.put(f"/api/deals/{deal['id']}", json=body).json()["probability"] == 70
