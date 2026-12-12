from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.db.session import get_db
from app.models.user import User
from app.schemas.event import AddSeatsRequest, EventCreate, EventResponse, EventUpdate
from app.services.event_service import EventService

router = APIRouter(prefix="/events", tags=["Events"])


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new event (Admin only)",
)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EventResponse:
    event = EventService(db).create_event(payload)
    return EventResponse.model_validate(event)


@router.get(
    "",
    response_model=list[EventResponse],
    status_code=status.HTTP_200_OK,
    summary="List all upcoming events",
)
def list_upcoming_events(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[EventResponse]:
    events = EventService(db).list_upcoming_events()
    return [EventResponse.model_validate(e) for e in events]


@router.get(
    "/all",
    response_model=list[EventResponse],
    status_code=status.HTTP_200_OK,
    summary="List all active events including past events (Admin only)",
)
def list_all_events(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> list[EventResponse]:
    events = EventService(db).list_all_events()
    return [EventResponse.model_validate(e) for e in events]


@router.get(
    "/search",
    response_model=list[EventResponse],
    status_code=status.HTTP_200_OK,
    summary="Search and filter upcoming events",
)
def search_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[EventResponse]:
    events = EventService(db).search_events(
        name=name,
        venue=venue,
        category=category,
        start_date=start_date,
        end_date=end_date,
        min_price=min_price,
        max_price=max_price,
    )
    return [EventResponse.model_validate(e) for e in events]


@router.put(
    "/{event_id}",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
    summary="Update an existing event (Admin only)",
)
def update_event(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EventResponse:
    event = EventService(db).update_event(event_id, payload)
    return EventResponse.model_validate(event)


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete an event while preserving booking history (Admin only)",
)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> dict[str, str]:
    return EventService(db).delete_event(event_id)


@router.post(
    "/{event_id}/add-seats",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
    summary="Add seats to an event (Admin only)",
)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EventResponse:
    event = EventService(db).add_seats(event_id, payload)
    return EventResponse.model_validate(event)
