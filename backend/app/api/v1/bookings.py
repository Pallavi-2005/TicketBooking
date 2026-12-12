from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.booking import BookingRequest, BookingResponse
from app.services.booking_service import BookingService

router = APIRouter(tags=["Bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Book one or more tickets for an upcoming event",
)
def book_tickets(
    event_id: int,
    payload: BookingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingResponse:
    booking = BookingService(db).book_tickets(event_id, current_user, payload)
    return BookingResponse.model_validate(booking)


@router.get(
    "/bookings/me",
    response_model=list[BookingResponse],
    status_code=status.HTTP_200_OK,
    summary="List the authenticated user's bookings",
)
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[BookingResponse]:
    bookings = BookingService(db).list_my_bookings(current_user)
    return [BookingResponse.model_validate(b) for b in bookings]


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    summary="Cancel an eligible booking and restore seats",
)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingResponse:
    booking = BookingService(db).cancel_booking(booking_id, current_user)
    return BookingResponse.model_validate(booking)
