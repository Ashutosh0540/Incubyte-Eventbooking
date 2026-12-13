# Architecture

## Architectural style
Use a modular monolith. One backend deployment, one frontend SPA and one PostgreSQL database. Deploy the frontend and API on the same site to support credentialed requests with `SameSite=Lax` cookies. Do not introduce microservices, message brokers or distributed transactions.

## High-level flow

```text
React SPA
   |
   | HTTPS / JSON / Secure HttpOnly JWT cookie + signed double-submit CSRF token
   v
Express routes
   |
   v
Middleware (authentication, authorization, validation)
   |
   v
Controllers (HTTP translation only)
   |
   v
Services (business rules and transaction orchestration)
   |
   v
Repositories / Prisma data access
   |
   v
PostgreSQL
```

## Backend modules
- `auth`: registration, login, CSRF-cookie bootstrap, cookie-based token issuance and logout.
- `events`: event CRUD, listing, search and seat additions.
- `bookings`: booking, booking history and cancellation.

Shared infrastructure:
- `app.ts` and `server.ts`
- `auth-middleware.ts` and `csrf-middleware.ts`
- `validation.ts`
- `db/prisma.ts`
- domain errors and centralized HTTP error mapping

## Layer responsibilities

### Routes
Declare HTTP method, path and middleware composition. No business logic.

### Middleware
Authenticate JWTs from Secure, HttpOnly cookies; validate the signed double-submit token on state-changing requests; authorize roles; validate request input; and handle cross-cutting concerns.

### Controllers
Read validated input and authenticated identity, call a service, map results to HTTP status and response DTOs. Do not contain SQL or booking rules.

### Services
Own use-case behavior and business rules. Coordinate transactions. Services should not depend on Express request/response objects.

### Repositories
Encapsulate persistence queries where doing so clarifies the code. Avoid creating generic repository frameworks or wrappers that merely duplicate Prisma.

### Database
Enforce relational integrity and invariants with primary keys, foreign keys, unique constraints, check constraints and transactions.

## Current backend structure

```text
backend/
  prisma/
    schema.prisma
    migrations/
  src/
    routes/
      events.ts
      bookings.ts
    admin-seed.ts
    auth-service.ts
    auth-middleware.ts
    booking-service.ts
    csrf-middleware.ts
    csrf.ts
    event-service.ts
    validation.ts
    db/prisma.ts
    types/express.d.ts
    app.ts
    server.ts
  tests/
    integration/
```

Route handlers perform input validation and HTTP response mapping. Business operations live in focused services, which use Prisma directly; separate repository wrappers are omitted because they would only forward Prisma calls.

## Current frontend structure

```text
frontend/
  src/
    App.tsx
    api.ts
    style.css
    test/setup.ts
```

## Dependency direction
HTTP layers depend inward on application services. Services depend on domain rules and data-access capabilities. Domain/business rules must not import Express or React.

## Pragmatism
Use interfaces only where they provide a real seam for testing or interchangeable behavior. Do not create an interface for every class or a generic repository abstraction without a concrete need.
