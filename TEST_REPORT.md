# Verification report

Checked on 2026-12-13 with Node.js `24.24.0` and npm `11.20.0`.

## Passed

- Standard clean `npm ci --no-audit --no-fund` installs for backend and frontend.
- Backend: `npm test` — 10 test files, 40 tests passed.
- Backend: `npm run build` — TypeScript compilation passed.
- Frontend: `npm test` — 1 test file, 3 tests passed.
- Frontend: `npm run build` — TypeScript check and Vite production build passed.
- Prisma `7.10.1`: client generation and schema validation passed.
- Backend HTTP smoke check: compiled server started; `GET /health` returned `{"status":"ok"}`.
- Frontend HTTP smoke check: Vite started and returned the SPA HTML.
- `git diff --check` passed.
- Full backend `npm audit --json` reported zero vulnerabilities after pinning transitive `effect` to `3.22.1`; Prisma remains pinned to `7.10.1`.

## Not verified

- The environment has a PostgreSQL 18 installation under `/Library/PostgreSQL/18`, but the approved stack calls for PostgreSQL 17. No server responded on `127.0.0.1:5432`. The existing data directory is owned by the `postgres` system account and `pg_ctl status` could not read its PID file from this environment.
- No `TEST_DATABASE_URL` is configured. `npm run test:integration` stopped with `TEST_DATABASE_URL is required for integration tests`; no integration test executed.
- `npm run db:migrate:test` stopped because `TEST_DATABASE_URL` is missing. The migration has not been applied to a PostgreSQL database.
- Consequently, real PostgreSQL check constraints, migration behavior, rollback, final-seat concurrency and concurrent cancellation remain unverified. Tests for these cases exist in `backend/tests/integration/booking-concurrency.test.ts` but have not run.
- A complete manual browser-to-database journey and screenshots remain pending.
- The root `prompts/` directory exists, but complete original AI conversation exports are not available to this assistant and have not been added.

No test, migration, concurrency result or screenshot is claimed for the unverified items.
