"""R8: pipeline order."""

from sqlalchemy import select

from accountable import db
from accountable.crm.tables import deals


def column(stage):
    with db.get_engine().connect() as conn:
        rows = conn.execute(
            select(deals.c.name, deals.c.position)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position)
        ).all()
    assert [r.position for r in rows] == list(range(len(rows)))
    return [r.name for r in rows]


def move(client, deal, stage, index):
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": index})
    assert response.status_code == 200
    return response.json()["deals"]


def setup(make):
    # Each new deal goes to the top, so create them in reverse.
    created = {name: make.deal(name, stage="new") for name in "DCBA"}
    for name in "ZY":
        created[name] = make.deal(name, stage="proposal")
    assert column("new") == ["A", "B", "C", "D"]
    assert column("proposal") == ["Y", "Z"]
    return created


def test_new_deal_goes_to_the_top(make):
    setup(make)


def test_move_down_within_a_column(client, make):
    d = setup(make)
    changed = move(client, d["A"], "new", 2)
    assert column("new") == ["B", "C", "A", "D"]
    assert {x["name"] for x in changed} == {"A", "B", "C"}


def test_move_up_within_a_column(client, make):
    d = setup(make)
    move(client, d["D"], "new", 1)
    assert column("new") == ["A", "D", "B", "C"]


def test_move_to_the_top_and_to_the_end(client, make):
    d = setup(make)
    move(client, d["C"], "new", 0)
    assert column("new") == ["C", "A", "B", "D"]
    move(client, d["C"], "new", 99)
    assert column("new") == ["A", "B", "D", "C"]


def test_move_across_columns(client, make):
    d = setup(make)
    changed = move(client, d["B"], "proposal", 1)
    assert column("new") == ["A", "C", "D"]
    assert column("proposal") == ["Y", "B", "Z"]
    by_name = {x["name"]: x for x in changed}
    assert set(by_name) == {"B", "C", "D", "Z"}
    assert by_name["B"]["stage"] == "proposal" and by_name["B"]["position"] == 1


def test_move_to_the_end_of_another_column(client, make):
    d = setup(make)
    move(client, d["A"], "proposal", 2)
    assert column("proposal") == ["Y", "Z", "A"]
    assert column("new") == ["B", "C", "D"]


def test_form_stage_change_goes_to_the_top(client, make):
    d = setup(make)
    body = {"name": "C", "stage": "proposal", "value_cents": d["C"]["value_cents"]}
    client.put(f"/api/deals/{d['C']['id']}", json=body)
    assert column("proposal") == ["C", "Y", "Z"]
    assert column("new") == ["A", "B", "D"]


def test_delete_closes_the_gap(client, make):
    d = setup(make)
    client.delete(f"/api/deals/{d['B']['id']}")
    assert column("new") == ["A", "C", "D"]
