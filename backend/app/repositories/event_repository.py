from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.event import Event


class EventRepository:
    """Data access layer for Event entities."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, event_id: int, include_deleted: bool = False) -> Event | None:
        stmt = select(Event).where(Event.id == event_id)
        if not include_deleted:
            stmt = stmt.where(Event.is_deleted.is_(False))
        return self.db.scalar(stmt)

    def get_by_code(self, event_code: str) -> Event | None:
        return self.db.scalar(
            select(Event).where(Event.event_code == event_code.strip().upper())
        )

    def list_upcoming(self) -> list[Event]:
        now = datetime.now(timezone.utc)
        stmt = (
            select(Event)
            .where(Event.is_deleted.is_(False), Event.event_date > now)
            .order_by(Event.event_date.asc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all_active(self) -> list[Event]:
        stmt = (
            select(Event)
            .where(Event.is_deleted.is_(False))
            .order_by(Event.event_date.asc())
        )
        return list(self.db.scalars(stmt).all())

    def search(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        include_past: bool = False,
    ) -> list[Event]:
        stmt = select(Event).where(Event.is_deleted.is_(False))

        if not include_past:
            stmt = stmt.where(Event.event_date > datetime.now(timezone.utc))
        if name:
            stmt = stmt.where(Event.name.ilike(f"%{name.strip()}%"))
        if venue:
            stmt = stmt.where(Event.venue.ilike(f"%{venue.strip()}%"))
        if category:
            stmt = stmt.where(Event.category.ilike(category.strip()))
        if start_date is not None:
            stmt = stmt.where(Event.event_date >= start_date)
        if end_date is not None:
            stmt = stmt.where(Event.event_date <= end_date)
        if min_price is not None:
            stmt = stmt.where(Event.ticket_price >= min_price)
        if max_price is not None:
            stmt = stmt.where(Event.ticket_price <= max_price)

        stmt = stmt.order_by(Event.event_date.asc())
        return list(self.db.scalars(stmt).all())

    def create(self, event: Event) -> Event:
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def save(self, event: Event) -> Event:
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event
