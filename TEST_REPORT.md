# Verification report

Checked on 2026-12-13. The final dependency installation and verification run used Node.js `24.24.0` and npm `11.21.3`. Dependency versions are pinned in package manifests and committed lockfiles.

## Runtime and dependency installation

- `node --version` returned `v24.24.0`; `npm --version` returned `11.21.3`.
- Clean `npm ci --no-audit --no-fund` completed from `backend/package-lock.json` (326 packages) and `frontend/package-lock.json` (126 packages).
- npm 11 skipped lifecycle scripts by default. The project explicitly approves only its pinned Prisma engine, Prisma CLI and bcrypt/esbuild scripts in backend package configuration; the optional platform watcher was skipped.

## PostgreSQL and migrations

- SQL `version()` reported PostgreSQL `17.12 (Homebrew)` on port `5432`. PostgreSQL 18 was not used.
- Kept the existing PostgreSQL 17 data directory and unrelated databases intact. Created dedicated `event_ticket_booking_development` and `event_ticket_booking_test` databases.
- Migration `20261213120000_initial` applied successfully to both databases. SQL confirmed the four expected application/migration tables in each database.
- SQL inspection confirmed primary keys, unique indexes on user email and event code, booking foreign keys, and ticket, price, seat-capacity and nonnegative-value check constraints.
- Development and test URLs use distinct database names. The guarded test migration command and integration-test setup refused a deliberately identical development/test URL before touching the database.
- `backend/.env` contains local configuration and is ignored by Git. No `.env` files are tracked.

## Test and build results on Node.js 24.24.0

- Backend `npm test`: **passed**, 10 test files, 40 tests.
- Backend `npm run test:integration`: **passed**, 1 file, 9 PostgreSQL integration tests against the separate PostgreSQL 17.12 test database.
- Backend `npm run build`: **passed**.
- `npx prisma validate`: **passed**.
- `npm run db:generate`: **passed** using Prisma `7.10.1`.
- Frontend `npm test`: **passed**, 1 test file, 3 tests.
- Frontend `npm run typecheck`: **passed**.
- Frontend `npm run build`: **passed**; Vite production bundle completed.

The PostgreSQL integration cases verified successful booking and historical price snapshots; insufficient-seat rejection without writes; two bookings competing for the final seat (one succeeds); transaction rollback on a foreign-key failure; simultaneous cancellation (capacity restored once); unique event codes after soft deletion; database capacity checks; capacity-reduction protection; and unchanged historical booking prices. The booking and cancellation concurrency cases assert that seat counts remain within event capacity and consistent with confirmed bookings.

## API and browser verification

- API health check returned `{"status":"ok"}`; the event API returned HTTP 200.
- Browser end-to-end flow completed on `http://localhost:5173`: admin login, event creation, update, seat addition and soft deletion; user registration/login, event discovery and name/price filtering, two-ticket booking, My Bookings, cancellation, and visible seat restoration.
- During this submission pass, created a separate showcase event and captured real Chrome screenshots for login, registration, upcoming events, search/filtering, event details/booking, My Bookings, successful cancellation, admin dashboard, event creation and event editing. Files are in `screenshots/` and are linked from `README.md`.
- Final development SQL inspection after the earlier end-to-end flow confirmed the seeded admin plus test user, one soft-deleted E2E event and a cancelled booking. That E2E event retained capacity 7 and availability 7; confirmed booking quantity was zero. The submission showcase event remains upcoming with its two-ticket booking cancelled and all five seats available.

## Final repository checks and submission gaps

- Clean installs, tests, type checks, production builds, Prisma validation, and both database migrations passed on the pinned Node.js version.
- `git diff --check` passed. Git status was reviewed before staging. No exact `.env` files are tracked; local backend/frontend `.env` files are ignored. The tracked-file scan found only template placeholders and the unit-test-only dummy database URL, not local credentials.
- All nine requested screenshot categories are captured; ten PNGs are present in `screenshots/` because event creation and editing have separate captures. The package lockfiles remain committed, and the final submission-preparation commit is recorded separately in Git history.
- `prompts/` contains only `.gitkeep`. Original AI conversation exports were not accessible in the environment and have not been fabricated. Export the original ChatGPT conversations from **Settings → Data Controls → Export Data**, extract the archive, and copy the original export files unchanged into `prompts/`.

The application and screenshot requirements are verified. Submission is **not fully ready** until the original AI conversation exports are added to `prompts/` and final repository checks/commit are complete.
