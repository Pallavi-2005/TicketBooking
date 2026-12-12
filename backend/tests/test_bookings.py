from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient


def _future_iso(hours: int = 48) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def _past_iso(hours: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()


def _create_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    code: str = "BOOK-01",
    price: str = "50.00",
    seats: int = 10,
    event_date: str | None = None,
) -> dict:
    resp = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": code,
            "name": f"Event {code}",
            "venue": "Main Hall",
            "category": "concert",
            "event_date": event_date or _future_iso(48),
            "ticket_price": price,
            "total_seats": seats,
        },
    )
    assert resp.status_code == 201
    return resp.json()


def _register_user(client: TestClient, email: str, name: str = "User") -> dict[str, str]:
    resp = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": "Password!123"},
    )
    assert resp.status_code == 201
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_book_tickets_success_and_price_snapshot(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = _create_event(client, admin_headers, code="SNAP-01", price="40.00", seats=10)
    event_id = event["id"]

    book_resp = client.post(
        f"/api/events/{event_id}/book",
        headers=user_headers,
        json={"tickets": 3},
    )
    assert book_resp.status_code == 201
    booking = book_resp.json()
    assert booking["tickets"] == 3
    assert booking["ticket_price_at_booking"] == "40.00"
    assert booking["total_price"] == "120.00"
    assert booking["status"] == "CONFIRMED"

    # Verify seats reduced
    events = client.get("/api/events", headers=user_headers).json()
    matched = next(e for e in events if e["id"] == event_id)
    assert matched["available_seats"] == 7

    # Admin updates price; historical booking total must not change
    upd = client.put(
        f"/api/events/{event_id}",
        headers=admin_headers,
        json={"ticket_price": "99.00"},
    )
    assert upd.status_code == 200

    my_bookings = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(my_bookings) == 1
    assert my_bookings[0]["ticket_price_at_booking"] == "40.00"
    assert my_bookings[0]["total_price"] == "120.00"


def test_book_invalid_quantities_rejected_without_changing_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = _create_event(client, admin_headers, code="VAL-01", seats=5)
    event_id = event["id"]

    for bad_payload in [
        {"tickets": 0},
        {"tickets": -2},
        {"tickets": 1.5},
        {"tickets": "two"},
    ]:
        resp = client.post(
            f"/api/events/{event_id}/book",
            headers=user_headers,
            json=bad_payload,
        )
        assert resp.status_code == 422

    too_many = client.post(
        f"/api/events/{event_id}/book",
        headers=user_headers,
        json={"tickets": 6},
    )
    assert too_many.status_code == 400

    # Available seats must remain 5
    events = client.get("/api/events", headers=user_headers).json()
    matched = next(e for e in events if e["id"] == event_id)
    assert matched["available_seats"] == 5


def test_book_past_and_nonexistent_event_rejected(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    past_event = _create_event(
        client, admin_headers, code="PAST-BK-1", event_date=_past_iso(2)
    )
    resp_past = client.post(
        f"/api/events/{past_event['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    )
    assert resp_past.status_code == 400

    resp_missing = client.post(
        "/api/events/999999/book",
        headers=user_headers,
        json={"tickets": 1},
    )
    assert resp_missing.status_code == 404


def test_my_bookings_isolated_per_user_and_survives_event_delete(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    other_headers = _register_user(client, "other@example.com", "Other User")
    event = _create_event(client, admin_headers, code="ISO-01", seats=10)
    event_id = event["id"]

    b1 = client.post(
        f"/api/events/{event_id}/book", headers=user_headers, json={"tickets": 2}
    )
    b2 = client.post(
        f"/api/events/{event_id}/book", headers=other_headers, json={"tickets": 1}
    )
    assert b1.status_code == 201
    assert b2.status_code == 201

    my_list = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(my_list) == 1
    assert my_list[0]["id"] == b1.json()["id"]

    # Deleting event preserves booking history
    assert client.delete(f"/api/events/{event_id}", headers=admin_headers).status_code == 200
    my_list_after = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(my_list_after) == 1
    assert my_list_after[0]["event"]["event_code"] == "ISO-01"


def test_cancellation_rules_and_seat_restoration(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    other_headers = _register_user(client, "intruder@example.com", "Intruder")
    event = _create_event(client, admin_headers, code="CANC-01", seats=10)
    event_id = event["id"]

    booking_id = client.post(
        f"/api/events/{event_id}/book", headers=user_headers, json={"tickets": 4}
    ).json()["id"]

    # Other user cannot cancel
    forbidden = client.post(
        f"/api/bookings/{booking_id}/cancel", headers=other_headers
    )
    assert forbidden.status_code == 403

    # Owner cancels successfully
    cancelled = client.post(
        f"/api/bookings/{booking_id}/cancel", headers=user_headers
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"

    # Seats restored to 10
    events = client.get("/api/events", headers=user_headers).json()
    assert next(e for e in events if e["id"] == event_id)["available_seats"] == 10

    # Duplicate cancellation rejected and seats remain 10
    dup = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert dup.status_code == 400
    events_after = client.get("/api/events", headers=user_headers).json()
    assert next(e for e in events_after if e["id"] == event_id)["available_seats"] == 10


def test_cancel_after_event_started_rejected(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    # Create event 1 hour in the future, book it, then move event_date to the past
    event = _create_event(
        client, admin_headers, code="STARTED-01", seats=10, event_date=_future_iso(1)
    )
    event_id = event["id"]
    booking_id = client.post(
        f"/api/events/{event_id}/book", headers=user_headers, json={"tickets": 2}
    ).json()["id"]

    upd = client.put(
        f"/api/events/{event_id}",
        headers=admin_headers,
        json={"event_date": _past_iso(1)},
    )
    assert upd.status_code == 200

    cancel_resp = client.post(
        f"/api/bookings/{booking_id}/cancel", headers=user_headers
    )
    assert cancel_resp.status_code == 400


def test_concurrent_booking_last_seat_prevents_overselling(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    event = _create_event(client, admin_headers, code="RACE-01", seats=1)
    event_id = event["id"]

    user_headers_list = [
        _register_user(client, f"racer{i}@example.com", f"Racer {i}") for i in range(5)
    ]

    def attempt_book(headers: dict[str, str]) -> int:
        resp = client.post(
            f"/api/events/{event_id}/book",
            headers=headers,
            json={"tickets": 1},
        )
        return resp.status_code

    with ThreadPoolExecutor(max_workers=5) as executor:
        statuses = list(executor.map(attempt_book, user_headers_list))

    assert statuses.count(201) == 1
    assert statuses.count(400) == 4

    events = client.get("/api/events", headers=user_headers_list[0]).json()
    matched = next(e for e in events if e["id"] == event_id)
    assert matched["available_seats"] == 0
