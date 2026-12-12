from datetime import datetime, timezone
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class EventCreate(BaseModel):
    """Payload to create a new event (Admin only)."""

    event_code: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=200)
    venue: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    event_date: datetime
    ticket_price: Decimal = Field(..., ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    total_seats: int = Field(..., ge=1, le=1_000_000)

    @field_validator("event_code")
    @classmethod
    def normalize_code(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("event_date")
    @classmethod
    def normalize_date(cls, v: datetime) -> datetime:
        return _ensure_utc(v)


class EventUpdate(BaseModel):
    """Payload to update an existing event (Admin only)."""

    event_code: str | None = Field(default=None, min_length=2, max_length=64)
    name: str | None = Field(default=None, min_length=2, max_length=200)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    event_date: datetime | None = None
    ticket_price: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=10, decimal_places=2
    )
    total_seats: int | None = Field(default=None, ge=1, le=1_000_000)

    @field_validator("event_code")
    @classmethod
    def normalize_code(cls, v: str | None) -> str | None:
        return v.strip().upper() if v is not None else None

    @field_validator("event_date")
    @classmethod
    def normalize_date(cls, v: datetime | None) -> datetime | None:
        return _ensure_utc(v) if v is not None else None


class AddSeatsRequest(BaseModel):
    """Payload to add seats to an existing event (Admin only)."""

    seats: int = Field(..., strict=True, ge=1, le=1_000_000)


class EventResponse(BaseModel):
    """Serialized event details."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    description: str | None
    event_date: datetime
    ticket_price: Decimal
    total_seats: int
    available_seats: int
    created_at: datetime
    updated_at: datetime
