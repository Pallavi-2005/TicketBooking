from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from app.models.booking import BookingStatus


class BookingRequest(BaseModel):
    """Payload to book one or more tickets for an event."""

    tickets: StrictInt = Field(..., ge=1, le=1000)


class BookingEventSummary(BaseModel):
    """Embedded event metadata preserved on booking records."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    event_date: datetime
    is_deleted: bool


class BookingResponse(BaseModel):
    """Serialized booking record with price snapshot and event summary."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    ticket_price_at_booking: Decimal
    total_price: Decimal
    booking_date: datetime
    status: BookingStatus
    event: BookingEventSummary
