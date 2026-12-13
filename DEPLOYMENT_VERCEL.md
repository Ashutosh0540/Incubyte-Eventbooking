# Vercel deployment

This repository deploys as two Vercel projects from the existing monorepo. The React app is a Vite static deployment with a small server-side API proxy. The Express app is a separate Vercel Node.js Function project. The browser calls only the frontend origin at `/api`; the frontend function forwards those requests to the environment-specific backend origin. This keeps cookies same-origin and prevents Preview deployments from accidentally calling Production.

No Vercel account, database provider, production credentials, or deployment has been configured or tested from this repository.

## Vercel projects

Create two projects from the same Git repository:

| Setting | Frontend project | Backend project |
| --- | --- | --- |
| Suggested project name | `event-ticket-booking-web` | `event-ticket-booking-api` |
| Root Directory | `frontend` | `backend` |
| Framework Preset | Vite | Express |
| Install Command | `npm ci` | `npm ci` |
| Build Command | `npm run build` | `npm run build` |
| Output Directory | `dist` | Leave unset; Vercel detects the Express function |
| Node.js Function Runtime | Node.js 24.x | Node.js 24.x |

Keep each project scoped to its listed root directory. Each package has its own lockfile and does not need files from the other package to build. The frontend Vercel project includes `frontend/api/[...path].ts` as its same-origin proxy function. The backend exports its Express `app` as the default export from the Vercel-detected `src/app.ts`; `src/server.ts` remains the local development entry point.

Vercel assigns each project a default `*.vercel.app` domain. Use the exact assigned domain in the settings below; do not assume the suggested project name is available unchanged. For example:

- Frontend production origin: `https://<frontend-default-domain>.vercel.app`
- Backend production origin: `https://<backend-default-domain>.vercel.app`

The Vercel default domains are sufficient; no custom domain is required.

## Vercel environment variables

Add variables to the project and environment shown. Vercel applies changed variables only to new deployments.

### Frontend project

| Variable | Production value | Preview value | Secret? |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | `/api` | No; this value is compiled into browser JavaScript |
| `BACKEND_API_ORIGIN` | Exact backend Production `https://<domain>.vercel.app` origin, without a trailing slash or path | Exact backend Preview deployment/branch origin, without a trailing slash or path | No, but keep it unprefixed by `VITE_` so it stays server-side |
| `BACKEND_PREVIEW_BYPASS_SECRET` | Not set | Optional; set only if the backend Preview project has Vercel Deployment Protection enabled | Yes |

The frontend proxy reads `BACKEND_API_ORIGIN` at function runtime. Configure a Preview value that points at a Preview backend and Preview database. For branch-specific Preview deployments, use a branch-specific environment variable override so each frontend Preview reaches the matching backend Preview. Never point Preview traffic at the Production API/database. If the backend Preview is protected, create its Vercel Protection Bypass for Automation secret and copy that secret into this frontend Preview-only variable; the proxy sends it as `x-vercel-protection-bypass`. Do not set this bypass secret in Production. Use the stable branch Preview URL as the frontend origin; exact per-commit Preview origins would need an explicit matching backend CORS allowlist value.

### Backend project

| Variable | Production | Preview | Secret? |
| --- | --- | --- | --- |
| `DATABASE_URL` | Managed PostgreSQL **pooled runtime** connection string | A separate Preview/staging database's pooled runtime connection string | Yes |
| `FRONTEND_ORIGIN` | Exact frontend Production origin, e.g. `https://<frontend-default-domain>.vercel.app` | Exact frontend Preview/branch origin | No |
| `JWT_SECRET` | Random secret with at least 32 bytes of entropy | A separate Preview-only random secret | Yes |
| `CSRF_SECRET` | A different random secret with at least 32 bytes of entropy | A separate Preview-only random secret | Yes |

Set `FRONTEND_ORIGIN` to one exact origin per deployment environment. The backend fails fast on Vercel if it is missing or malformed. The current CORS middleware accepts a comma-separated list if additional exact origins are intentionally needed; do not use `*` with credentials. Do not include a trailing slash in an origin. The same-origin frontend proxy forwards the browser's `Origin`, cookies, and `X-CSRF-Token` header to Express.

Vercel supplies `NODE_ENV=production` to Production Functions. The existing cookie configuration therefore remains `HttpOnly`, `Secure` in production, `SameSite=Lax`, and scoped to `/api`. Login continues to issue the existing 15-minute JWT. CSRF continues to use the signed double-submit cookie and `X-CSRF-Token` header.

Do not add `MIGRATION_DATABASE_URL`, `ADMIN_SEED_DATABASE_URL`, `ADMIN_SEED_EMAIL`, or `ADMIN_SEED_PASSWORD` to the frontend or backend Vercel project environments. They are operator-only inputs for separate, controlled commands described below.

Never configure `DATABASE_URL`, JWT/CSRF secrets, or admin credentials as `VITE_*` values. Vite embeds every `VITE_*` value in public client assets.

## Managed PostgreSQL setup

Provision a managed PostgreSQL database before the first backend deployment. Do not use the local development database. Create separate Production and Preview databases; do not share the Production database with Preview or tests.

Use the provider's TLS-enabled pooled connection URL for Vercel's `DATABASE_URL` (application traffic). Prefer the provider's transaction pooler for serverless connections. Use its direct/non-pooled connection URL only for migrations and the controlled admin seed. The backend Prisma PostgreSQL adapter reuses its module-level client and limits each warm Function instance to three local pool connections. This is a per-instance limit, not a global cap; confirm that the provider's pooler/database plan can support the number of concurrent Vercel instances. Configure the Vercel Function region close to the database region.

Prisma generation during `npm run build` does not apply migrations or connect to PostgreSQL. Prisma's config requires `DATABASE_URL` to exist while the backend builds, so provide the appropriate pooled Production or Preview value in the corresponding Vercel environment.

## Migrations

Vercel build commands intentionally do not run migrations. Apply the checked-in migrations as an explicit release operation, after a database backup and review of the pending migration SQL. `db:migrate:deploy` requires the separately supplied direct connection string `MIGRATION_DATABASE_URL` and maps it to Prisma's `DATABASE_URL` only for that CLI process.

From the repository root, after securely loading the desired environment's direct database URL from an approved secret manager into `MIGRATION_DATABASE_URL`:

```sh
cd backend
npm ci
npm run db:migrate:deploy
```

For Production, supply the Production direct URL. For Preview, supply the Preview direct URL. Do not put a Production migration URL in the Preview environment, and do not run `prisma migrate dev`, `db push`, reset, drop, or reinitialization commands against Production. The repository does not run any database migration during Vercel Preview or Production builds.

## Initial admin provisioning

Run admin seeding as a separate operator action after the chosen database migrations have succeeded. Load these values from a secure operator secret manager for the target environment:

- `ADMIN_SEED_DATABASE_URL`: direct URL for the target database
- `ADMIN_SEED_EMAIL`: intended administrator email
- `ADMIN_SEED_PASSWORD`: a strong unique password (at least 12 characters)

Then run from `backend/`:

```sh
npm ci
npm run db:seed
```

The seed reads only `ADMIN_SEED_DATABASE_URL`; it does not fall back to the runtime `DATABASE_URL`. Keep the seed credentials out of Git, Vercel project variables, build logs, and command history. Run it once for the intended environment and rotate the admin password through the normal account process after provisioning.

## Build and deployment commands

Link each directory to its corresponding Vercel project in the Vercel CLI or select the same Git repository and set the Root Directory values above. CLI commands, after project settings and environment variables have been configured:

```sh
cd backend
npx vercel link
npm ci
npm test
npm run build
npx vercel deploy
```

Then deploy the matching frontend Preview:

```sh
cd frontend
npx vercel link
npm ci
npm test
npm run typecheck
npm run build
npx vercel deploy
```

Verify the Preview deployment end to end against the Preview database before production. For the Production release, first back up the managed database, review pending migration SQL, and apply the migration using the explicit operator command above. Then deploy the backend and verify its `/health` response and API routes; deploy the frontend and verify that its `/api/*` proxy reaches the Production backend. The explicit Production deployment commands are:

```sh
cd backend
npx vercel deploy --prod
```

```sh
cd frontend
npx vercel deploy --prod
```

The `npx vercel deploy` commands are documented only; they were not run. This preparation did not deploy the application, create a Vercel project, create a database, or execute migrations/seeding.

## Pre-deployment checks still required

- Create both Vercel projects and confirm each project's assigned default `.vercel.app` domain.
- Create separate managed Preview and Production PostgreSQL databases and configure their pooled runtime URLs.
- Set all environment variables for the correct Vercel project/environment, keeping Production and Preview isolated.
- Run migrations against Preview, seed a Preview admin, and verify the Preview app and proxy before considering Production.
- Back up Production and review pending migration SQL before the controlled Production migration.
- Run the same smoke checks against the Production deployment after deploying; verify secure cookies, CSRF-protected writes, and admin authorization.

No deployment is claimed successful until these external setup and runtime checks have actually completed.
