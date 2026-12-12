# Assessment Compliance Checklist

## Backend API Endpoints
- [x] `POST /api/auth/register` (always creates `USER` role)
- [x] `POST /api/auth/login` (returns JWT access token)
- [x] `POST /api/events` (Admin only)
- [x] `GET /api/events` (Protected, upcoming events)
- [x] `GET /api/events/search` (Protected, filter by name, venue, category, date range, price range)
- [x] `PUT /api/events/{id}` (Admin only)
- [x] `DELETE /api/events/{id}` (Admin only, preserves historical bookings)
- [x] `POST /api/events/{id}/book` (Protected, atomic seat deduction)
- [x] `POST /api/events/{id}/add-seats` (Admin only)
- [x] `GET /api/bookings/me` (Protected, own bookings only)
- [x] `POST /api/bookings/{id}/cancel` (Protected, owner only, before event start)

## Business Rules
- [x] Unique `event_code` enforced at app and DB levels
- [x] Ticket count: integer >= 1 and <= `available_seats`
- [x] No booking for past events (full UTC datetime comparison)
- [x] Booking record stores user, event, tickets, `ticket_price_at_booking`, `total_price`, `booking_date`, `status`
- [x] Cancellation: owner only, before event start, sets `CANCELLED`, restores seats
- [x] Duplicate cancellation prevented
- [x] Concurrency: row-level locking (`SELECT ... FOR UPDATE`) prevents overselling
- [x] Event deletion: soft-delete + `ON DELETE RESTRICT` preserves historical booking records

## Frontend & Deliverables
- [x] Login & Registration forms with validation
- [x] Events dashboard with search & filters
- [x] Booking UI with disabled states for sold-out and past events
- [x] My Bookings page with cancel confirmation
- [x] Admin dashboard (create, edit, delete events, add seats)
- [x] Backend & Frontend automated tests + `test-reports/`
- [x] `README.md` with Neon setup, local run instructions, and "My AI Usage"
- [x] `screenshots/` of live application (10 screenshots)
- [x] `prompts/` with complete AI conversation history
- [x] Conventional commits with AI co-author trailers
