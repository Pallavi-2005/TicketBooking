from datetime import datetime, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.schemas.booking import BookingRequest


class BookingService:
    """Transactional business logic for ticket booking and cancellation."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = BookingRepository(db)

    def book_tickets(self, event_id: int, user: User, payload: BookingRequest) -> Booking:
        """Atomically book tickets using PostgreSQL row-level locking (FOR UPDATE)."""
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

            now = datetime.now(timezone.utc)
            event_date = (
                event.event_date.replace(tzinfo=timezone.utc)
                if event.event_date.tzinfo is None
                else event.event_date
            )
            if event_date <= now:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot book tickets for an event that has already started",
                )

            if payload.tickets > event.available_seats:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Only {event.available_seats} seat(s) available",
                )

            event.available_seats -= payload.tickets
            total_price = (event.ticket_price * payload.tickets).quantize(Decimal("0.01"))

            booking = Booking(
                user_id=user.id,
                event_id=event.id,
                tickets=payload.tickets,
                ticket_price_at_booking=event.ticket_price,
                total_price=total_price,
                status=BookingStatus.CONFIRMED,
            )
            self.db.add(booking)
            self.db.commit()
            self.db.refresh(booking)
            # Load event relationship for response serialization
            return self.db.scalar(
                select(Booking)
                .options(joinedload(Booking.event))
                .where(Booking.id == booking.id)
            )  # type: ignore[return-value]
        except HTTPException:
            self.db.rollback()
            raise
        except Exception:
            self.db.rollback()
            raise

    def list_my_bookings(self, user: User) -> list[Booking]:
        return self.repo.list_by_user(user.id)

    def cancel_booking(self, booking_id: int, user: User) -> Booking:
        """Cancel an eligible booking and atomically restore event seats."""
        try:
            booking = self.db.scalar(
                select(Booking).where(Booking.id == booking_id).with_for_update()
            )
            if booking is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found"
                )

            if booking.user_id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only cancel your own bookings",
                )

            if booking.status == BookingStatus.CANCELLED:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Booking is already cancelled",
                )

            event = self.db.scalar(
                select(Event).where(Event.id == booking.event_id).with_for_update()
            )
            if event is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Event not found"
                )

            now = datetime.now(timezone.utc)
            event_date = (
                event.event_date.replace(tzinfo=timezone.utc)
                if event.event_date.tzinfo is None
                else event.event_date
            )
            if event_date <= now:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot cancel a booking after the event has started",
                )

            booking.status = BookingStatus.CANCELLED
            event.available_seats += booking.tickets

            self.db.commit()
            return self.db.scalar(
                select(Booking)
                .options(joinedload(Booking.event))
                .where(Booking.id == booking.id)
            )  # type: ignore[return-value]
        except HTTPException:
            self.db.rollback()
            raise
        except Exception:
            self.db.rollback()
            raise
