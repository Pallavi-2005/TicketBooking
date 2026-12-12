# Automated Test Report

## Summary

| Suite | Tool | Total Tests | Passed | Failed | Skipped | Coverage | Raw Output |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| Backend API & Concurrency | `pytest` + `pytest-cov` | 20 | 20 | 0 | 0 | 92% | [backend-pytest.txt](./backend-pytest.txt) |
| Frontend UI & Validation | `vitest` + React Testing Library | 8 | 8 | 0 | 0 | N/A | [frontend-vitest.txt](./frontend-vitest.txt) |
| **Total** | | **28** | **28** | **0** | **0** | | |

## Backend Test Coverage Breakdown
- **Database Target**: Isolated Neon PostgreSQL `test` branch (`TEST_DATABASE_URL`), never the primary application database.
- **Key Areas Verified**:
  - Registration, duplicate email rejection (`409`), privilege escalation prevention (`role: ADMIN` ignored on public signup)
  - Argon2 password hashing & JWT token validation (`401` on missing/invalid tokens)
  - Idempotent administrator seeding (`scripts/seed_admin.py`)
  - Admin-only event creation, update, soft-deletion, and atomic `add-seats` (`403` for normal users)
  - Unique `event_code` enforcement (`409`)
  - Upcoming event listing & multi-filter search (name, venue, category, date range, price range)
  - Ticket quantity validation (`0`, negative, decimal, string, exceeding available seats)
  - Past-event booking rejection & price snapshot preservation
  - Booking ownership isolation & cancellation rules (before event start, duplicate cancellation blocked, seats restored once)
  - Concurrent last-seat booking via `ThreadPoolExecutor` + PostgreSQL `SELECT ... FOR UPDATE` row locking (1 succeeds, 4 fail, `available_seats = 0`)

## How to Reproduce

### Backend Tests
```bash
cd backend
.\.venv\Scripts\pytest.exe --cov=app --cov-report=term-missing -v
```

### Frontend Tests
```bash
cd frontend
npm test
```
