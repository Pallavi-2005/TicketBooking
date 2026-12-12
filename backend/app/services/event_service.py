from datetime import datetime, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event import Event
from app.repositories.event_repository import EventRepository
from app.schemas.event import AddSeatsRequest, EventCreate, EventUpdate


class EventService:
    """Business logic for creating, searching, updating, and deleting events."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = EventRepository(db)

    def create_event(self, payload: EventCreate) -> Event:
        if self.repo.get_by_code(payload.event_code) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Event code '{payload.event_code}' already exists",
            )

        event = Event(
            event_code=payload.event_code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category.strip().lower(),
            description=payload.description.strip() if payload.description else None,
            event_date=payload.event_date,
            ticket_price=payload.ticket_price,
            total_seats=payload.total_seats,
            available_seats=payload.total_seats,
        )
        try:
            return self.repo.create(event)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Event code '{payload.event_code}' already exists",
            )

    def list_upcoming_events(self) -> list[Event]:
        return self.repo.list_upcoming()

    def list_all_events(self) -> list[Event]:
        return self.repo.list_all_active()

    def search_events(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[Event]:
        if start_date and start_date.tzinfo is None:
            start_date = start_date.replace(tzinfo=timezone.utc)
        if end_date and end_date.tzinfo is None:
            end_date = end_date.replace(tzinfo=timezone.utc)
        if min_price is not None and max_price is not None and min_price > max_price:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="min_price cannot exceed max_price",
            )
        return self.repo.search(
            name=name,
            venue=venue,
            category=category,
            start_date=start_date,
            end_date=end_date,
            min_price=min_price,
            max_price=max_price,
        )

    def update_event(self, event_id: int, payload: EventUpdate) -> Event:
        event = self.repo.get_by_id(event_id)
        if event is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

        if payload.event_code is not None and payload.event_code != event.event_code:
            existing = self.repo.get_by_code(payload.event_code)
            if existing is not None and existing.id != event.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Event code '{payload.event_code}' already exists",
                )
            event.event_code = payload.event_code

        if payload.name is not None:
            event.name = payload.name.strip()
        if payload.venue is not None:
            event.venue = payload.venue.strip()
        if payload.category is not None:
            event.category = payload.category.strip().lower()
        if payload.description is not None:
            event.description = payload.description.strip()
        if payload.event_date is not None:
            event.event_date = payload.event_date
        if payload.ticket_price is not None:
            event.ticket_price = payload.ticket_price
        if payload.total_seats is not None:
            booked_seats = event.total_seats - event.available_seats
            if payload.total_seats < booked_seats:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"total_seats cannot be less than already booked seats ({booked_seats})",
                )
            event.total_seats = payload.total_seats
            event.available_seats = payload.total_seats - booked_seats

        return self.repo.save(event)

    def delete_event(self, event_id: int) -> dict[str, str]:
        """Soft-delete an event so historical booking records remain intact and never orphaned."""
        event = self.repo.get_by_id(event_id)
        if event is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

        event.is_deleted = True
        self.repo.save(event)
        return {"message": f"Event '{event.event_code}' deleted"}

    def add_seats(self, event_id: int, payload: AddSeatsRequest) -> Event:
        """Atomically add seats to an active event using a row lock."""
        try:
            event = self.db.scalar(
                select(Event)
                .where(Event.id == event_id, Event.is_deleted.is_(False))
                .with_for_update()
            )
            if event is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Event not found"
                )
            event.total_seats += payload.seats
            event.available_seats += payload.seats
            self.db.commit()
            self.db.refresh(event)
            return event
        except HTTPException:
            self.db.rollback()
            raise
        except Exception:
            self.db.rollback()
            raise
