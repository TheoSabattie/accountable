"""The API answers only Accountable's own pages on this computer."""

import json


def test_another_host_name_is_refused(client):
    # DNS rebinding: a website's name pointed at 127.0.0.1.
    response = client.get("/api/contacts", headers={"Host": "evil.example:8000"})
    assert response.status_code == 400


def test_local_host_names_are_accepted(client):
    for host in ("localhost:5173", "127.0.0.1:8000", "[::1]:8000", "localhost"):
        assert client.get("/api/meta", headers={"Host": host}).status_code == 200


def test_a_write_from_another_origin_is_refused(client):
    response = client.post(
        "/api/organizations",
        json={"name": "Evil"},
        headers={"Origin": "https://evil.example"},
    )
    assert response.status_code == 403
    assert client.get("/api/organizations").json() == []


def test_a_write_from_the_page_itself_is_accepted(client):
    response = client.post(
        "/api/organizations",
        json={"name": "Acme"},
        headers={"Origin": "http://127.0.0.1"},
    )
    assert response.status_code == 201


def test_a_delete_from_another_origin_is_refused(client, make):
    organization = make.organization()
    response = client.delete(
        f"/api/organizations/{organization['id']}",
        headers={"Origin": "https://evil.example"},
    )
    assert response.status_code == 403
    assert len(client.get("/api/organizations").json()) == 1


def test_a_body_that_is_not_declared_json_is_refused(client):
    # What a cross-site "simple" request looks like: no preflight, no JSON type.
    body = json.dumps({"name": "Evil"})
    for headers in ({}, {"Content-Type": "text/plain"}):
        response = client.post("/api/organizations", content=body, headers=headers)
        assert response.status_code == 415
    assert client.get("/api/organizations").json() == []
