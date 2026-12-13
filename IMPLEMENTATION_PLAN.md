# Implementation Plan

## Time-box
The initial focused implementation target is 120 minutes. This is a prioritization plan, not a guarantee that a complete polished application can be finished in that time.

## Priority order
1. Pin Node.js `24.24.0` LTS, stable Prisma packages `7.10.1`, PostgreSQL driver `pg` `8.23.1`, TypeScript `5.9.3`, and PostgreSQL `17.12`.
2. Commit package lockfiles and configure development and separate PostgreSQL test databases.
3. Database integrity.
4. Authentication and authorization, including HttpOnly JWT cookies and CSRF protection.
5. Event management and search.
6. Booking and cancellation transactions.
7. Backend and frontend tests, including PostgreSQL concurrency tests.
8. Minimal frontend and submission verification.

## Setup decisions
- Use npm and commit each package's lockfile so installs reproduce the pinned dependency graph.
- Pin `prisma`, `@prisma/client`, and `@prisma/adapter-pg` to `7.10.1`; pin `pg` to `8.23.1`. Use stable Prisma 7; do not use Prisma 8 release candidates or floating `latest` tags. Pin TypeScript to `5.9.3`, which exceeds Prisma 7's documented TypeScript minimum of 5.4.
- Pin runtime and test dependencies in `backend/package.json` and `frontend/package.json`; the backend uses Zod `4.6.7`, bcrypt `6.0.0`, JWT `9.0.3`, and security middleware. A narrow `effect` `3.22.1` override patches a transitive Prisma CLI advisory without changing Prisma `7.10.1`.
- Use Node.js `24.24.0` LTS and PostgreSQL `17.12`; both are supported stable releases, and Prisma 7 documents PostgreSQL 17 support.
- Keep the development and test PostgreSQL databases separate. Use `DATABASE_URL` for development and `TEST_DATABASE_URL` for integration tests; test commands must target only the latter.
- `npm run db:migrate:test` refuses missing or same-database test URLs. `npm run test:integration` sets the Prisma runtime URL from `TEST_DATABASE_URL` and excludes database tests from the default unit suite.
- Read initial admin credentials from environment variables in the seed. Provide placeholders only in `.env.example`; never commit real credentials.
- Store the 15-minute JWT in an HttpOnly, SameSite=Lax cookie that is Secure in production. `GET /api/auth/csrf` sets a signed HttpOnly double-submit cookie and returns the matching token for the frontend to hold in memory and send in `X-CSRF-Token`. Logout clears the auth cookie but cannot revoke a copied JWT before expiry. Deploy the frontend and API on the same site.
- Preserve booking price snapshots permanently. Include sold-out upcoming events in discovery, exclude past and soft-deleted events from listing and search, and apply inclusive date/price filters that support a single bound. Parse date-only filters in Asia/Kolkata and query with a start-inclusive, next-day-exclusive interval.

Version compatibility was checked on 2026-12-13 against the [Prisma 7 system requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements), [Prisma 7 supported databases](https://www.prisma.io/docs/orm/v7/reference/supported-databases), [Node.js release schedule](https://nodejs.org/en/about/previous-releases), and npm listings for [Prisma Client](https://www.npmjs.com/package/@prisma/client), [Prisma PostgreSQL adapter](https://www.npmjs.com/package/@prisma/adapter-pg), and [node-postgres](https://www.npmjs.com/package/pg). Keep these exact pins in package manifests and commit lockfiles; change them only through a reviewed compatibility update.

## Two-hour schedule

| Time | Work | Exit condition |
|---|---|---|
| 0-10 min | Fresh repo, backend/frontend scaffold, env setup | App skeleton runs |
| 10-25 min | Prisma schema and migration | PostgreSQL schema exists |
| 25-40 min | Auth tests and implementation | Register/login, cookie JWT, CSRF and logout work |
| 40-60 min | Event tests and endpoints | Core event operations work |
| 60-85 min | Booking/cancellation tests and transactions | Atomic booking/cancel works |
| 85-100 min | Critical integration/concurrency tests | High-risk cases verified |
| 100-112 min | Minimal React flows | Login, event list, booking, bookings |
| 112-120 min | Full verification, commits, README notes | Reproducible working state |

## Scope cuts if time is running out
Cut or simplify:
- visual polish
- advanced pagination
- Swagger UI
- deployment
- optional monitoring

Do not cut:
- database persistence
- role authorization
- booking transaction
- cancellation ownership/status checks
- meaningful backend tests
- AI history and assessment compliance

## Definition of done for the first vertical slice
A registered user can log in, view an upcoming event, book available tickets, see the booking in My Bookings and cancel it before event start. Admin operations and search must also be completed for full assessment coverage.

## Time realism
A complete assessment-quality implementation with genuine TDD, frontend, concurrency tests, documentation and submission artifacts may take longer than two hours from an empty repository. Do not fake tests or commit history to meet the time box.
