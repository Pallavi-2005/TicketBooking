from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient


def _future_iso(days: int = 10) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _past_iso(days: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def test_create_event_as_admin_succeeds(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    resp = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "CONF-2026-01",
            "name": "Global Tech Summit",
            "venue": "Bengaluru Convention Center",
            "category": "conference",
            "description": "Annual engineering summit",
            "event_date": _future_iso(15),
            "ticket_price": "149.99",
            "total_seats": 200,
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["event_code"] == "CONF-2026-01"
    assert data["total_seats"] == 200
    assert data["available_seats"] == 200
    assert data["ticket_price"] == "149.99"


def test_create_event_as_normal_user_forbidden(
    client: TestClient, user_headers: dict[str, str]
) -> None:
    resp = client.post(
        "/api/events",
        headers=user_headers,
        json={
            "event_code": "USR-01",
            "name": "Unauthorized Event",
            "venue": "Some Venue",
            "category": "concert",
            "event_date": _future_iso(5),
            "ticket_price": "50.00",
            "total_seats": 100,
        },
    )
    assert resp.status_code == 403


def test_create_event_duplicate_code_rejected(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    payload = {
        "event_code": "DUP-001",
        "name": "First Event",
        "venue": "Arena A",
        "category": "concert",
        "event_date": _future_iso(10),
        "ticket_price": "75.00",
        "total_seats": 50,
    }
    first = client.post("/api/events", headers=admin_headers, json=payload)
    assert first.status_code == 201

    second = client.post(
        "/api/events",
        headers=admin_headers,
        json={**payload, "name": "Second Event"},
    )
    assert second.status_code == 409


def test_list_upcoming_events_requires_auth_and_filters_past(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    assert client.get("/api/events").status_code == 401

    client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "PAST-01",
            "name": "Past Show",
            "venue": "Old Hall",
            "category": "theatre",
            "event_date": _past_iso(2),
            "ticket_price": "30.00",
            "total_seats": 40,
        },
    )
    client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "UPCOMING-01",
            "name": "Future Concert",
            "venue": "Main Stadium",
            "category": "concert",
            "event_date": _future_iso(7),
            "ticket_price": "99.50",
            "total_seats": 500,
        },
    )

    resp = client.get("/api/events", headers=user_headers)
    assert resp.status_code == 200
    events = resp.json()
    codes = [e["event_code"] for e in events]
    assert "UPCOMING-01" in codes
    assert "PAST-01" not in codes


def test_search_events_with_all_filters(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    events_data = [
        {
            "event_code": "SRCH-01",
            "name": "Rock Symphony Night",
            "venue": "Mumbai Arena",
            "category": "concert",
            "event_date": _future_iso(5),
            "ticket_price": "120.00",
            "total_seats": 100,
        },
        {
            "event_code": "SRCH-02",
            "name": "PyCon India",
            "venue": "Hyderabad Expo",
            "category": "conference",
            "event_date": _future_iso(20),
            "ticket_price": "45.00",
            "total_seats": 300,
        },
        {
            "event_code": "SRCH-03",
            "name": "Championship Finals",
            "venue": "Mumbai Stadium",
            "category": "sports",
            "event_date": _future_iso(30),
            "ticket_price": "200.00",
            "total_seats": 1000,
        },
    ]
    for ev in events_data:
        assert client.post("/api/events", headers=admin_headers, json=ev).status_code == 201

    by_name = client.get("/api/events/search?name=symphony", headers=user_headers)
    assert by_name.status_code == 200
    assert [e["event_code"] for e in by_name.json()] == ["SRCH-01"]

    by_venue = client.get("/api/events/search?venue=mumbai", headers=user_headers)
    assert by_venue.status_code == 200
    assert {e["event_code"] for e in by_venue.json()} == {"SRCH-01", "SRCH-03"}

    by_category = client.get("/api/events/search?category=conference", headers=user_headers)
    assert by_category.status_code == 200
    assert [e["event_code"] for e in by_category.json()] == ["SRCH-02"]

    by_price = client.get(
        "/api/events/search?min_price=100&max_price=150", headers=user_headers
    )
    assert by_price.status_code == 200
    assert [e["event_code"] for e in by_price.json()] == ["SRCH-01"]

    start_date = (datetime.now(timezone.utc) + timedelta(days=15)).isoformat()
    end_date = (datetime.now(timezone.utc) + timedelta(days=25)).isoformat()
    by_date = client.get(
        "/api/events/search",
        params={"start_date": start_date, "end_date": end_date},
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["event_code"] for e in by_date.json()] == ["SRCH-02"]


def test_update_delete_and_add_seats_as_admin(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    create_resp = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "EVT-EDIT-1",
            "name": "Original Name",
            "venue": "Hall 1",
            "category": "theatre",
            "event_date": _future_iso(10),
            "ticket_price": "60.00",
            "total_seats": 50,
        },
    )
    event_id = create_resp.json()["id"]

    # Normal user cannot update, add seats, or delete
    assert (
        client.put(
            f"/api/events/{event_id}",
            headers=user_headers,
            json={"name": "Hacked"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/events/{event_id}/add-seats",
            headers=user_headers,
            json={"seats": 10},
        ).status_code
        == 403
    )
    assert client.delete(f"/api/events/{event_id}", headers=user_headers).status_code == 403

    # Admin updates event
    upd = client.put(
        f"/api/events/{event_id}",
        headers=admin_headers,
        json={"name": "Updated Theatre Show", "ticket_price": "75.00"},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Updated Theatre Show"
    assert upd.json()["ticket_price"] == "75.00"

    # Admin adds seats
    add_seats = client.post(
        f"/api/events/{event_id}/add-seats",
        headers=admin_headers,
        json={"seats": 25},
    )
    assert add_seats.status_code == 200
    assert add_seats.json()["total_seats"] == 75
    assert add_seats.json()["available_seats"] == 75

    # Invalid seat addition rejected
    bad_seats = client.post(
        f"/api/events/{event_id}/add-seats",
        headers=admin_headers,
        json={"seats": 0},
    )
    assert bad_seats.status_code == 422

    # Admin deletes event
    deleted = client.delete(f"/api/events/{event_id}", headers=admin_headers)
    assert deleted.status_code == 200

    # Deleted event no longer appears in upcoming events
    listed = client.get("/api/events", headers=user_headers).json()
    assert all(e["id"] != event_id for e in listed)
