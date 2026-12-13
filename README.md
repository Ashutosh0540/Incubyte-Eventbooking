# Incubyte Event Ticket Booking System

A TypeScript modular monolith with an Express API, PostgreSQL database and React/Vite client. Core behavior follows the repository's approved API, security, business-rule and transaction documents.

## Stack

- Node.js `24.24.0`, TypeScript `5.9.3`, Express 5
- PostgreSQL 17, Prisma `7.10.1` with the PostgreSQL adapter
- React 19, Vite, Tailwind CSS 4
- Zod, bcrypt, signed short-lived JWT cookies
- Vitest, Supertest and React Testing Library

Exact dependency versions are pinned in each package manifest and lockfile. Prisma 8 release candidates are not used.

## Documentation map

Read the assessment and design documents alongside the implementation:

1. `PROJECT_BRIEF.md`
2. `REQUIREMENTS.md`
3. `ACCEPTANCE_CRITERIA.md`
4. `ARCHITECTURE.md`
5. `DATABASE_SCHEMA.md`
6. `BUSINESS_RULES.md`
7. `TRANSACTION_DESIGN.md`
8. `API_CONTRACTS.md`
9. `SECURITY.md`
10. `TDD_STRATEGY.md`
11. `CODING_STANDARDS.md`
12. `IMPLEMENTATION_PLAN.md`
13. `TASK_BREAKDOWN.md`
14. `CODEX_WORKFLOW.md`
15. `ARCHITECTURE_DECISIONS.md`
16. `AI_USAGE.md`
17. `SUBMISSION_CHECKLIST.md`

## Engineering principles

- Use Red-Green-Refactor for meaningful behavior.
- Keep one modular monolith; keep HTTP routes thin and business rules in services.
- Use PostgreSQL constraints and transactions for integrity.
- Enforce authorization on the backend and validate all external input.
- Keep commits reviewable and truthful; never commit secrets.
- Review AI-generated changes and preserve original prompt exports for assessment.

## Setup

Requirements: Node.js `24.24.0`, npm (the Node.js package manager), PostgreSQL `17.12`, and Git. The PostgreSQL adapter and Prisma dependencies are pinned in the backend lockfile. Do not use PostgreSQL 18 or Prisma 8 release candidates.

Install and select the pinned Node.js release with nvm, then install both packages from the committed lockfiles:

```sh
nvm install 24.24.0
nvm use 24.24.0
node --version  # v24.24.0
npm --version   # 11.21.3 in the verified environment
(cd backend && npm ci)
(cd frontend && npm ci)
```

### PostgreSQL and environment

Start PostgreSQL `17.12` and create separate development and test databases. For a local PostgreSQL role with database creation privileges:

```sh
createdb event_ticket_booking_development
createdb event_ticket_booking_test
```

Copy the backend environment template and configure database and application secrets locally:

```sh
cd backend
cp .env.example .env
```

Set `DATABASE_URL` to the development database and `TEST_DATABASE_URL` to the separate test database in `backend/.env`. Replace the JWT, CSRF and admin seed placeholders with strong private values. Configure `FRONTEND_ORIGIN` for the browser origin. `backend/.env` is ignored by Git; never commit it or put credentials in source control. Copy `frontend/.env.example` to `frontend/.env` only if the API base URL differs from its local default.

### Generate Prisma Client and migrate

```sh
cd backend
npm run db:generate
npm run db:migrate
npm run db:migrate:test
```

`db:migrate:test` checks that `TEST_DATABASE_URL` is distinct from `DATABASE_URL`. PostgreSQL integration tests refuse to run if the test URL is missing or points at the development database.

### Seed the administrator

Set `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` in the local backend environment, then provision the administrator:

```sh
cd backend
npm run db:seed
```

Seed credentials are read from the environment and are not stored in source control.

## Run the application

Run these in separate terminals from the repository root:

```sh
cd backend && npm run dev
cd frontend && npm run dev
```

The API listens on `http://localhost:3000`; Vite serves the client at `http://localhost:5173`. The frontend sends credentialed requests to `VITE_API_BASE_URL` and holds the signed CSRF token in memory. Browser authentication uses an HttpOnly `access_token` cookie. Production must use HTTPS so the cookie can be Secure.

## API

- `GET /api/auth/csrf`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
- `GET /api/events`, `GET /api/events/search`
- Admin: `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`
- Authenticated: `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`

See `API_CONTRACTS.md` for request/response shapes and status codes. Events shown in discovery are upcoming and not soft-deleted; sold-out events remain visible with booking disabled. Date-only search filters use Asia/Kolkata day boundaries.

## Tests and checks

Run backend unit/HTTP tests, frontend tests, type checks and production builds:

```sh
(cd backend && npm test && npm run build)
(cd frontend && npm test && npm run typecheck && npm run build)
```

Database-backed tests require a migrated, separate `TEST_DATABASE_URL`:

```sh
cd backend
npm run db:migrate:test
npm run test:integration
```

The integration suite exercises final-seat concurrency, cancellation concurrency and transaction rollback against real PostgreSQL. It refuses to run without `TEST_DATABASE_URL` and guards against pointing at the development database. Do not treat mocked service tests as proof of database concurrency correctness.

See [TEST_REPORT.md](TEST_REPORT.md) for the commands executed, actual PostgreSQL and end-to-end results, and remaining submission gaps.

For Vercel project settings, same-origin API proxying, managed PostgreSQL environment variables, controlled migration and seed commands, and deployment verification steps, see [DEPLOYMENT_VERCEL.md](DEPLOYMENT_VERCEL.md).

## Screenshots

The `screenshots/` directory contains genuine PNG captures from the running application in Chrome:

- `login.png` and `registration.png`
- `upcoming-events.png` and `event-search-filters.png`
- `event-details-booking.png`, `my-bookings.png`, and `successful-cancellation.png`
- `admin-dashboard.png`, `event-creation.png`, and `event-editing.png`

These are local verification captures and contain no seeded account credentials.

## Architecture

The backend is one deployable Express process. Routes validate HTTP input and call focused services. Prisma uses its PostgreSQL adapter; booking, cancellation and capacity changes run in database transactions with parameterized `SELECT ... FOR UPDATE` locks. The React client is a single-page interface with cookie credentials, CSRF headers, event search, booking history and role-aware admin controls. Backend authorization remains authoritative.

## My AI Usage

ChatGPT/Codex assisted with documentation review, test scenario design, implementation and debugging. The developer is responsible for reviewing and explaining the submitted work. Every AI-assisted commit uses the required Codex co-author trailer.

The assessment requires complete exported AI conversation histories in the root `prompts/` directory. At this review, `prompts/` contains only `.gitkeep`; original exports were not accessible in the workspace and have not been reconstructed. To complete this requirement, export the original conversations from the ChatGPT account (Settings → Data Controls → Export Data), extract the downloaded archive, and copy the original conversation export files into `prompts/` without editing or converting them. See `AI_USAGE.md` for the assessment's history and reflection requirements.
