# Task Breakdown

Work in small tasks. Each task should have a clear test and a verifiable outcome. Checkboxes reflect the repository status on 2026-12-13; database-dependent checks remain open until run against PostgreSQL.

## T0 — Repository and tooling
- [x] Create a fresh repository.
- [x] Initialize backend TypeScript/Express.
- [x] Initialize frontend React/Vite/Tailwind.
- [ ] Configure formatting/linting only if time permits.
- [x] Add `.env.example` and `.gitignore`.
- [x] Make initial truthful commit.

## T1 — Database foundation
- [x] Define User, Event and Booking models.
- [x] Define enums and relations.
- [x] Add unique and check constraints.
- [x] Create migration.
- [x] Add an environment-based admin seed mechanism.
- [x] Guard test migrations and integration setup to use a distinct `TEST_DATABASE_URL`.
- [ ] Verify migration against PostgreSQL.

## T2 — Authentication
- [x] Write registration and login tests.
- [x] Implement registration with bcrypt and public USER role.
- [x] Implement login with a 15-minute JWT in an HttpOnly cookie.
- [x] Test the CSRF bootstrap endpoint and signed double-submit cookie/header validation.
- [x] Enforce `X-CSRF-Token` on state-changing routes, including register, login and logout.
- [x] Test logout clears the cookie; document stateless revocation limits.
- [x] Add authentication and server-side admin-role middleware.
- [x] Test public registration cannot create ADMIN.
- [x] Assert the issued JWT lifetime is 15 minutes.

## T3 — Event management
- [x] Implement admin event creation, upcoming listing and validated search.
- [x] Test event creation and upcoming listing, sold-out visibility and partial filters.
- [x] Implement updates with confirmed-booking capacity protection.
- [x] Implement soft deletion and atomic seat addition.
- [ ] Add focused endpoint tests for update, duplicate code, deletion/history and seat addition.

## T4 — Booking
- [x] Test positive ticket validation, past-event rejection, insufficient seats and successful booking.
- [x] Implement transaction, event row lock, Decimal total and historical price snapshot.
- [x] Write rollback-on-insert-failure integration test (execution pending PostgreSQL).
- [x] Write final-seat concurrency integration test (execution pending PostgreSQL).

## T5 — Cancellation
- [x] Test owner, non-owner, already-cancelled and after-start behavior at service level.
- [x] Implement transaction, Booking-then-Event lock order and seat restoration.
- [x] Write concurrent cancellation integration test (execution pending PostgreSQL).

## T6 — Frontend
- [x] Registration and login forms, cookie-based API client and session restore.
- [x] Upcoming event list, search/filter UI and booking quantity UI.
- [x] My Bookings, cancellation and admin event create/update/delete/seat controls.
- [x] Loading, empty and error states; responsive layout.
- [ ] Verify a complete manual flow against a reachable API/database.
- [ ] Capture screenshots.

## T7 — Submission
- [x] Run backend unit/HTTP tests and frontend tests.
- [x] Compile backend and frontend.
- [x] Write README setup steps and `My AI Usage`.
- [x] Keep the required AI co-author trailer in the implementation commit.
- [ ] Verify migrations and concurrency tests against PostgreSQL.
- [ ] Export complete AI histories to `prompts/` in original format.
- [x] Generate the final test report.
- [ ] Capture screenshots.
- [ ] Verify a public repository or Git bundle.

Do not mark database migration, rollback or concurrency verification complete based on mocked tests. The implementation includes tests for those cases, but they require an accessible PostgreSQL 17 test database.
