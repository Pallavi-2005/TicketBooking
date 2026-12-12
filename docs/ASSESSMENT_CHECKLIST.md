# Assessment Compliance Checklist

## Backend API Endpoints
- [ ] `POST /api/auth/register` (always creates `USER` role)
- [ ] `POST /api/auth/login` (returns JWT access token)
- [ ] `POST /api/events` (Admin only)
- [ ] `GET /api/events` (Protected, upcoming events)
- [ ] `GET /api/events/search` (Protected, filter by name, venue, category, date range, price range)
- [ ] `PUT /api/events/{id}` (Admin only)
- [ ] `DELETE /api/events/{id}` (Admin only, preserves historical bookings)
- [ ] `POST /api/events/{id}/book` (Protected, atomic seat deduction)
- [ ] `POST /api/events/{id}/add-seats` (Admin only)
- [ ] `GET /api/bookings/me` (Protected, own bookings only)
- [ ] `POST /api/bookings/{id}/cancel` (Protected, owner only, before event start)

## Business Rules
- [ ] Unique `event_code` enforced at app and DB levels
- [ ] Ticket count: integer >= 1 and <= `available_seats`
- [ ] No booking for past events (full UTC datetime comparison)
- [ ] Booking record stores user, event, tickets, `ticket_price_at_booking`, `total_price`, `booking_date`, `status`
- [ ] Cancellation: owner only, before event start, sets `CANCELLED`, restores seats
- [ ] Duplicate cancellation prevented
- [ ] Concurrency: row-level locking prevents overselling
- [ ] Event deletion: referential integrity preserves historical booking records

## Frontend & Deliverables
- [ ] Login & Registration forms with validation
- [ ] Events dashboard with search & filters
- [ ] Booking UI with disabled states for sold-out and past events
- [ ] My Bookings page with cancel confirmation
- [ ] Admin dashboard (create, edit, delete events, add seats)
- [ ] Backend & Frontend automated tests + `test-reports/`
- [ ] `README.md` with Neon setup, local run instructions, and "My AI Usage"
- [ ] `screenshots/` of live application
- [ ] `prompts/` with complete AI conversation history
- [ ] Conventional commits with AI co-author trailers
