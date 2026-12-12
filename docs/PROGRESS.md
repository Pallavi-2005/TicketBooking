# Project Progress — Event Ticket Booking System

## Phase 1: Project Initialization
- [x] Inspect workspace and Incubyte assessment PDF
- [x] Initialize new Git repository on `main`
- [x] Create modular backend and frontend directory structure
- [ ] Set up Python virtual environment and install backend dependencies
- [ ] Initialize isolated PostgreSQL test database
- [ ] Create initial Git commit

## Phase 2: Database & Backend Foundation
- [ ] Configure SQLAlchemy 2.x engine and session management
- [ ] Implement User, Event, and Booking models with constraints & UTC timestamps
- [ ] Configure Alembic and generate initial migration
- [ ] Verify database schema and constraints

## Phase 3: Authentication (TDD)
- [ ] Write failing auth tests (register, duplicate email, login, JWT, RBAC)
- [ ] Implement registration, Argon2 password hashing, JWT login, dependencies
- [ ] Implement idempotent admin seeding script (`scripts/seed_admin.py`)

## Phase 4: Event Management & Search (TDD)
- [ ] Write failing event CRUD and search/filter tests
- [ ] Implement event repository, service, and API endpoints
- [ ] Enforce unique `event_code`, admin RBAC, and referential integrity on delete

## Phase 5: Booking Engine & Concurrency (TDD)
- [ ] Write failing booking, cancellation, rollback, and concurrency tests
- [ ] Implement transactional booking with `SELECT ... FOR UPDATE` row locking
- [ ] Implement price snapshots, seat restoration, and duplicate-cancellation guard

## Phase 6: Backend Verification
- [ ] Run full pytest suite with coverage and generate report

## Phase 7: Frontend Development
- [ ] Initialize React + TypeScript + Vite + Tailwind CSS
- [ ] Build Auth (Login/Register), Events Dashboard, Search/Filter, Booking Modal/Page, My Bookings, Admin Dashboard

## Phase 8: Frontend Testing & Integration
- [ ] Write Vitest + React Testing Library tests
- [ ] Integrate with live FastAPI backend and verify all workflows

## Phase 9 & 10: QA, Documentation & Deliverables
- [ ] Capture application screenshots
- [ ] Finalize `README.md`, `test-reports/`, `prompts/`
- [ ] Verify Git commit history and AI co-author trailers
