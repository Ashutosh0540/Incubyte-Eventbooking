# Vercel multi-service deployment

The repository is configured as one Vercel project using Vercel Services. The Vercel project root is the repository root. Vercel builds the `backend` and `frontend` services from their own package roots and gives the deployment one shared `*.vercel.app` domain. Vercel currently lists Services as Beta on all plans; if the Services framework option is unavailable in the account, request/enable feature access before deploying.

## Services and public paths

| Service | Root | Framework | Public ingress | Calls |
| --- | --- | --- | --- | --- |
| `frontend` | `frontend` | Vite | `/api/*` and all remaining paths | Calls `backend` through the `BACKEND_URL` binding |
| `backend` | `backend` | Express | Internal only; no top-level rewrite targets it | Managed PostgreSQL via `DATABASE_URL` |

Browser requests still use the existing `/api/...` paths and same-origin cookies. The top-level routes send all public traffic to the frontend service. Its server-side `frontend/api/[...path].ts` function forwards `/api/*` requests to the backend binding. The backend remains private to Vercel service calls; it has no public rewrite. No runtime backend-to-frontend call exists, so there is no reverse binding.

The request path is preserved through Vercel routing. Express already mounts the API at `/api`, so the proxy forwards that original prefix without rewriting the API contract. The frontend service's SPA fallback rewrites other unmatched paths to `index.html`.

## Root `vercel.json`

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "services": {
    "backend": {
      "root": "backend",
      "framework": "express",
      "installCommand": "npm ci",
      "buildCommand": "npm run build"
    },
    "frontend": {
      "root": "frontend",
      "framework": "vite",
      "installCommand": "npm ci",
      "buildCommand": "npm run build",
      "outputDirectory": "dist",
      "bindings": [
        {
          "type": "service",
          "service": "backend",
          "format": "url",
          "env": "BACKEND_URL"
        }
      ],
      "rewrites": [
        { "source": "/(.*)", "destination": "/index.html" }
      ]
    }
  },
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": { "service": "frontend" }
    },
    {
      "source": "/(.*)",
      "destination": { "service": "frontend" }
    }
  ]
}
```

The frontend binding is Vercel-injected at function runtime. Do not add `BACKEND_URL` as a manual project environment variable. The binding does not make the backend publicly reachable. Both service routes must share the same `*.vercel.app` origin for the existing `HttpOnly`, `Secure` in Production, `SameSite=Lax` cookies.

## Vercel project setup

Create one Vercel project from this Git repository. In **Project Settings → Build and Deployment**, set **Root Directory** to `.` and **Framework Preset** to `Services`; set the Production Branch to `main`. Do not create separate Vercel projects for the packages. The root `vercel.json` owns shared public routing; service build settings are scoped inside each service because Services mode does not allow top-level framework/build settings. If `Services` is not available as a framework option, the account needs Vercel Services Beta access before this configuration can deploy.

The frontend function is a Node.js function and the backend is the Express service. Vercel detects the default-exported Express app in `backend/src/app.ts`; `backend/src/server.ts` remains for local development.

Enable Vercel system environment variables so the backend can add the exact generated deployment and branch origins (`VERCEL_URL`, `VERCEL_BRANCH_URL`, and `VERCEL_PROJECT_PRODUCTION_URL`) to its CORS allowlist. These are concrete deployment hosts, not a wildcard. Set the repository's default production `.vercel.app` origin as `FRONTEND_ORIGIN` as well.

## Environment variables

Vercel project environment variables are shared with the services in that deployment. Configure separate Production and Preview values for all database and auth secrets. Do not set the generated `BACKEND_URL` binding yourself.

| Variable | Production | Preview | Secret? |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | `/api` | No; embedded in frontend assets |
| `FRONTEND_ORIGIN` | Exact production `https://<project-default-domain>.vercel.app` origin | Exact project origin for the Preview branch | No |
| `DATABASE_URL` | Managed PostgreSQL pooled runtime URL | Separate Preview database pooled runtime URL | Yes |
| `JWT_SECRET` | Random secret, at least 32 bytes | Separate Preview-only secret, at least 32 bytes | Yes |
| `CSRF_SECRET` | Different random secret, at least 32 bytes | Separate Preview-only secret, at least 32 bytes | Yes |

The frontend must use `VITE_API_BASE_URL=/api` in Vercel builds so browser API requests reach the same deployment origin. Never put database URLs, JWT/CSRF secrets, or admin credentials in a `VITE_*` variable. Vite embeds `VITE_*` values into public browser assets.

The backend verifies the exact configured `FRONTEND_ORIGIN` and adds Vercel's exact deployment, branch, and production domains when those system variables are exposed. It does not allow wildcard origins. Keep CORS credentials enabled. The browser uses the existing signed double-submit CSRF cookie and `X-CSRF-Token` header. Login continues issuing the existing 15-minute JWT cookie.

Do not add `MIGRATION_DATABASE_URL`, `ADMIN_SEED_DATABASE_URL`, `ADMIN_SEED_EMAIL`, or `ADMIN_SEED_PASSWORD` to Vercel. These are operator-only inputs for explicit migration and seed commands.

## Managed PostgreSQL

Provision separate managed Preview and Production databases. Do not use the local development or test database in Vercel. Set `DATABASE_URL` to the provider's TLS-enabled pooled runtime URL. The Prisma PostgreSQL adapter reuses its module-level client and caps each warm Function instance at three local pool connections; the database provider's pooler still needs enough capacity for concurrent serverless instances. Place the backend Functions near the database region.

The backend build runs `prisma generate` and TypeScript compilation only; it does not connect to the database or apply migrations. Prisma's configuration requires `DATABASE_URL` to exist during build, so each Vercel environment must have its own pooled URL configured before building.

## Migrations and admin seed

Vercel builds do not run database migrations. Use the provider's direct, TLS-enabled connection URL only for the operator-run migration and seed actions. Before Production migrations, back up the database and review the migration SQL.

From `backend/`, securely load the target environment's direct connection URL into `MIGRATION_DATABASE_URL`, then run:

```sh
npm ci
npm run db:migrate:deploy
```

For admin seeding, securely load `ADMIN_SEED_DATABASE_URL`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD`, then run:

```sh
npm run db:seed
```

The seed requires its separate `ADMIN_SEED_DATABASE_URL`; it does not fall back to the runtime `DATABASE_URL`. Keep seed credentials out of Git and Vercel variables. No migration or seed is run by the Vercel build.

## Local and remote commands

Install the Vercel CLI and link from the repository root. The root services configuration runs both services together:

```sh
npx vercel link
npx vercel dev --local
```

Then build each package independently before deploying a Preview:

```sh
(cd backend && npm ci && npm test && npm run build)
(cd frontend && npm ci && npm test && npm run typecheck && VITE_API_BASE_URL=/api npm run build)
npx vercel deploy
```

Verify the Preview app, same-origin `/api` requests, cookies, CSRF-protected writes, and admin routes before deploying Production. After migrations are reviewed and applied explicitly, deploy with `npx vercel deploy --prod`. Deployment and production-database operations remain manual and are not run by this repository's build command.
