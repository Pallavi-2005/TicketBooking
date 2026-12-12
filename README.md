# EventPass — Event Ticket Booking System

A full-stack, production-quality **Event Ticket Booking System** built with **FastAPI**, **SQLAlchemy 2.x**, **PostgreSQL (Neon Free Tier)**, **Alembic**, **React**, **TypeScript**, **Vite**, and **Tailwind CSS**, following strict **Test-Driven Development (TDD)** and clean layered architecture.

---

## Project Overview & Problem Statement

Modern event platforms must handle concurrent ticket reservations without overselling seats, preserve historical pricing snapshots for financial accuracy, enforce strict role-based access control between attendees and administrators, and prevent accidental data loss when events are modified or removed.

**EventPass** solves this with:
- **Transactional concurrency control** using PostgreSQL `SELECT ... FOR UPDATE` row-level locks so simultaneous requests for the last seat can never oversell.
- **Immutable booking price snapshots** (`ticket_price_at_booking` and `total_price` stored in `NUMERIC(10, 2)` / `NUMERIC(12, 2)`) so subsequent price updates never alter past receipts.
- **Referential-integrity preservation** (`ON DELETE RESTRICT` + soft deletion) so deleting an event hides it from upcoming listings while keeping historical user bookings intact.

---

## Main Features

### Attendee (User) Features
- Register (`USER` role enforced server-side) and sign in with JWT authentication.
- Browse upcoming events with live seat availability indicators.
- Search and filter events by **name**, **venue**, **category**, **date range**, and **price range**.
- Book one or multiple tickets with real-time total price calculation.
- Disabled booking controls for **sold-out** or **already-started** events.
- View personal booking history (**My Bookings**) and cancel eligible bookings before event start with confirmation.

### Administrator Features
- Dedicated **Admin Dashboard** (hidden from normal users in UI and protected by `require_admin` RBAC on the backend).
- Create new events with unique `event_code` enforcement.
- Edit existing event details, pricing, and capacities.
- Atomically add seats to events (`POST /api/events/{id}/add-seats`).
- Soft-delete events without orphaning historical booking records.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic, Psycopg 3, PyJWT, `pwdlib[argon2]` |
| **Database** | Cloud-hosted **Neon PostgreSQL (Free Tier)** with SSL (`sslmode=require`) |
| **Backend QA** | Pytest, `pytest-cov`, HTTPX (`TestClient`), Ruff |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Axios, React Hook Form, Zod, Lucide Icons |
| **Frontend QA** | Vitest, React Testing Library, ESLint, Prettier |

---

## Architecture Overview

The backend follows a clean **Router → Service → Repository → ORM Model** layered architecture:
- **Routers (`app/api/v1/`)**: Thin HTTP handlers, OpenAPI metadata, and dependency injection.
- **Schemas (`app/schemas/`)**: Strict Pydantic v2 input validation (e.g., `StrictInt` for ticket quantities) and safe response serialization.
- **Services (`app/services/`)**: Business rules, UTC datetime checks, transactional locking (`with_for_update()`), and atomic rollbacks.
- **Repositories (`app/repositories/`)**: Parameterized SQLAlchemy 2.x queries.
- **Core (`app/core/`)**: Environment configuration (`pydantic-settings`), Argon2 hashing, JWT tokens, and RBAC dependencies.

### Directory Structure

```text
TicketBooking/
├── backend/
│   ├── alembic/
│   │   ├── versions/0001_initial_schema.py
│   │   └── env.py
│   ├── app/
│   │   ├── api/v1/          # auth.py, events.py, bookings.py
│   │   ├── core/            # config.py, security.py, dependencies.py
│   │   ├── db/              # base.py, session.py
│   │   ├── models/          # user.py, event.py, booking.py
│   │   ├── repositories/    # user_repository.py, event_repository.py, booking_repository.py
│   │   ├── schemas/         # auth.py, event.py, booking.py
│   │   ├── services/        # auth_service.py, event_service.py, booking_service.py
│   │   └── main.py
│   ├── scripts/seed_admin.py
│   ├── tests/               # conftest.py, test_auth.py, test_events.py, test_bookings.py
│   ├── alembic.ini
│   ├── pyproject.toml
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/             # client.ts, auth.ts, events.ts, bookings.ts
│   │   ├── components/      # BookingModal.tsx, ConfirmModal.tsx
│   │   ├── contexts/        # AuthContext.tsx
│   │   ├── layouts/         # AppLayout.tsx
│   │   ├── pages/           # LoginPage, RegisterPage, EventsPage, MyBookingsPage, AdminDashboardPage
│   │   ├── routes/          # ProtectedRoute.tsx
│   │   ├── test/            # auth.test.tsx, events.test.tsx, bookings_and_admin.test.tsx
│   │   ├── types/           # index.ts
│   │   ├── utils/           # format.ts
│   │   └── App.tsx
│   ├── package.json
│   └── .env.example
├── docs/                    # PROGRESS.md, ASSESSMENT_CHECKLIST.md
├── prompts/                 # Complete AI session transcripts
├── screenshots/             # Live application screenshots
├── test-reports/            # Raw pytest/vitest outputs & TEST_REPORT.md
└── README.md
```

---

## Database Schema & Relationships

- **`users`**: `id` (PK), `name`, `email` (Unique, Indexed), `hashed_password` (Argon2), `role` (`USER` | `ADMIN`), `created_at`, `updated_at`.
- **`events`**: `id` (PK), `event_code` (Unique, Indexed), `name`, `venue`, `category`, `description`, `event_date` (UTC `TIMESTAMPTZ`), `ticket_price` (`NUMERIC(10,2)`), `total_seats`, `available_seats`, `is_deleted` (soft-delete flag), `created_at`, `updated_at`.
  - Check constraints: `ticket_price >= 0`, `total_seats >= 0`, `available_seats >= 0`, `available_seats <= total_seats`.
- **`bookings`**: `id` (PK), `user_id` (FK → `users.id`, `ON DELETE RESTRICT`), `event_id` (FK → `events.id`, `ON DELETE RESTRICT`), `tickets`, `ticket_price_at_booking` (`NUMERIC(10,2)`), `total_price` (`NUMERIC(12,2)`), `booking_date` (UTC `TIMESTAMPTZ`), `status` (`CONFIRMED` | `CANCELLED`).
  - Check constraints: `tickets >= 1`, `ticket_price_at_booking >= 0`, `total_price >= 0`.

---

## API Endpoints

Interactive OpenAPI / Swagger documentation is available at `http://localhost:8000/docs` when the backend is running.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `USER` account and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user profile |
| `POST` | `/api/events` | Admin | Create a new event (unique `event_code`) |
| `GET` | `/api/events` | Protected | List all upcoming non-deleted events |
| `GET` | `/api/events/all` | Admin | List all active events including past events |
| `GET` | `/api/events/search` | Protected | Filter by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, `max_price` |
| `PUT` | `/api/events/{id}` | Admin | Update event details |
| `DELETE` | `/api/events/{id}` | Admin | Soft-delete event while preserving booking history |
| `POST` | `/api/events/{id}/add-seats` | Admin | Atomically add seats to an event |
| `POST` | `/api/events/{id}/book` | Protected | Atomically book tickets (`{"tickets": N}`) |
| `GET` | `/api/bookings/me` | Protected | List authenticated user's bookings |
| `POST` | `/api/bookings/{id}/cancel` | Protected | Cancel own booking before event start & restore seats |

---

## Neon PostgreSQL Setup & Isolated Test Database

### Why Neon PostgreSQL?
Neon provides a serverless, cloud-hosted PostgreSQL Free Tier with instant branching and zero local database server installation required.

### Creating a Free Neon Account & Project
1. Sign up for a free account at [https://neon.com/](https://neon.com/) (no credit card required on the Free plan).
2. Create a new project (e.g., `ticketbooking`).
3. Copy the primary connection string and set it in `backend/.env` using the `postgresql+psycopg://` driver prefix:
   ```env
   DATABASE_URL=postgresql+psycopg://USER:PASSWORD@ENDPOINT.neon.tech/neondb?sslmode=require
   ```
4. **Isolated Test Database**: Create a second Neon branch (e.g., `test`) or a separate local PostgreSQL database and set `TEST_DATABASE_URL` in `backend/.env`. Our `tests/conftest.py` enforces `TEST_DATABASE_URL != DATABASE_URL` so automated and concurrency tests **never** touch primary application data.

---

## Local Setup & Running the Application

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit backend/.env with your Neon DATABASE_URL, TEST_DATABASE_URL, JWT_SECRET_KEY, and ADMIN_* credentials
```

### 2. Run Alembic Migrations
```bash
cd backend
.\.venv\Scripts\alembic.exe upgrade head
```

### 3. Seed Administrator Account
Public `/api/auth/register` always creates a `USER` account. Create the initial `ADMIN` account idempotently using environment variables:
```bash
cd backend
.\.venv\Scripts\python.exe -m scripts.seed_admin
```

### 4. Start Backend Server (`localhost:8000`)
```bash
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 5. Frontend Setup & Start (`localhost:5173`)
```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Test Execution & Report

### Backend Tests (Pytest + Coverage against PostgreSQL)
```bash
cd backend
.\.venv\Scripts\pytest.exe --cov=app --cov-report=term-missing -v
```
- **Result**: **20 passed, 0 failed, 0 skipped** — **92% statement coverage**.

### Frontend Tests (Vitest + React Testing Library)
```bash
cd frontend
npm test
```
- **Result**: **8 passed, 0 failed, 0 skipped**.

See [test-reports/TEST_REPORT.md](./test-reports/TEST_REPORT.md) for the full report and raw logs.

---

## Application Screenshots

| Screen | Preview |
| :--- | :--- |
| **Registration Page** | ![Register](screenshots/01_register_page.png) |
| **Login Page** | ![Login](screenshots/02_login_page.png) |
| **Events Dashboard** | ![Events](screenshots/03_events_dashboard.png) |
| **Search & Filtering** | ![Search](screenshots/04_event_search_filter.png) |
| **Booking Modal** | ![Booking Modal](screenshots/05_booking_modal.png) |
| **My Bookings** | ![My Bookings](screenshots/06_my_bookings.png) |
| **Cancellation Modal** | ![Cancel Modal](screenshots/09_cancellation_modal.png) |
| **Cancelled Booking** | ![Cancelled](screenshots/10_booking_cancelled.png) |
| **Admin Dashboard** | ![Admin Dashboard](screenshots/07_admin_dashboard.png) |
| **Create Event Modal** | ![Create Event](screenshots/08_admin_create_event.png) |

---

## My AI Usage

**AI Tool Used:** Google Antigravity (powered by Gemini) was used as an AI-assisted coding and engineering partner throughout the project.

### How AI Assisted

**1. Architecture & Database Design**

I took the lead in defining the application's overall architecture, backend structure, database requirements, and key technical decisions. I established the layered FastAPI architecture using SQLAlchemy 2.x and Alembic, along with PostgreSQL as the database.

I defined important data-handling and integrity requirements, including decimal-based monetary fields, UTC timestamp handling, `ON DELETE RESTRICT`, and soft-delete strategies. Antigravity assisted in translating these architectural decisions into implementation and handling repetitive setup and boilerplate code.

**2. Test-Driven Development (TDD)**

I followed a Red-Green-Refactor development approach throughout the project. I defined the expected application behavior and business rules, while using AI to accelerate the generation of initial test suites for authentication, events, bookings, and frontend components.

I used the generated test failures to guide implementation, reviewed the test scenarios, validated edge cases, and iteratively refined the implementation until the tests passed. Ruff and ESLint were used to maintain code quality.

**3. Implementation & Debugging**

I drove the implementation by breaking down requirements into individual modules, defining expected behavior, and reviewing the generated code against the application's requirements.

AI assisted with repetitive implementation tasks, boilerplate generation, and investigating technical issues. Two notable issues encountered during development were:

- **SQLAlchemy transaction management:** Encountered transaction conflicts caused by SQLAlchemy 2.x autobegin behavior when authentication queries accessed the database session before explicit transaction handling. Investigated the issue and implemented explicit commit/rollback management with row-level locking using `with_for_update()` in seat management and ticket booking operations.
- **Neon PostgreSQL connectivity:** Encountered a Windows DNS resolution issue with the Neon PostgreSQL endpoint. Investigated the connectivity problem and resolved it using `hostaddr` configuration while preserving TLS SNI for secure connections.

I reviewed the proposed fixes and verified their behavior against the actual PostgreSQL environment.

**4. Documentation & Verification**

AI assisted in preparing the README, test reports, and Playwright-based browser automation for validating application workflows.

I manually configured and verified Neon PostgreSQL authentication, inspected the generated database schemas, reviewed test outputs, checked Ruff/ESLint results, and validated the application's UI through live browser testing.

I also identified screenshots captured during loading states and re-ran the walkthroughs to ensure the final screenshots represented fully loaded application screens.

### Manual Review & Verification

Throughout development, I remained involved in the engineering process rather than treating AI-generated output as a finished solution. I reviewed architectural decisions, validated business requirements, inspected generated implementations, investigated failures, and verified the final application against a real PostgreSQL database rather than relying exclusively on mocks.

### Reflection on AI-Assisted Development

I used AI as a productivity multiplier rather than relying on it to independently build the entire application. My primary focus was on understanding the requirements, defining the architecture, making technical decisions, designing the database and business rules, reviewing implementations, and validating correctness.

Antigravity significantly reduced the time spent on repetitive coding, boilerplate setup, initial test generation, and documentation, allowing me to focus more on the core engineering aspects of the project.

The experience helped me understand how to integrate autonomous AI coding tools into a structured software development workflow while retaining responsibility for the system's design, correctness, and final quality.

---

## Known Limitations
- The Neon Free Tier database suspends compute after inactivity; the first request after idle may take ~1–2 seconds for cold start.
- Local Windows DNS resolvers that fail to resolve `*.aws.neon.tech` may require adding `&hostaddr=<IPv4>` to `DATABASE_URL` / `TEST_DATABASE_URL` in `backend/.env`.
