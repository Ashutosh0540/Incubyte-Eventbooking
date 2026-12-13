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
- config
- middleware
- error types and error handler
- validation schemas
- database client
- logging utilities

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

## Suggested backend structure

```text
backend/
  prisma/
    schema.prisma
    migrations/
  src/
    config/
    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.repository.ts
        auth.schemas.ts
      events/
        event.routes.ts
        event.controller.ts
        event.service.ts
        event.repository.ts
        event.schemas.ts
      bookings/
        booking.routes.ts
        booking.controller.ts
        booking.service.ts
        booking.repository.ts
        booking.schemas.ts
    middleware/
    errors/
    app.ts
    server.ts
  tests/
```

## Suggested frontend structure

```text
frontend/
  src/
    app/
    components/
    features/
      auth/
      events/
      bookings/
      admin/
    pages/
    services/
    hooks/
    types/
```

## Dependency direction
HTTP layers depend inward on application services. Services depend on domain rules and data-access capabilities. Domain/business rules must not import Express or React.

## Pragmatism
Use interfaces only where they provide a real seam for testing or interchangeable behavior. Do not create an interface for every class or a generic repository abstraction without a concrete need.
