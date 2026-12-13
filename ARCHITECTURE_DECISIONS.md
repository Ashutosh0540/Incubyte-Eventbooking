# Architecture Decision Records

Record meaningful decisions here. Update when a decision changes; do not silently drift from the architecture.

## ADR-001: Modular monolith
**Decision:** One Express backend organized by auth, events and bookings modules.

**Reason:** The domain and assessment scope do not justify distributed services. A modular monolith is simpler to develop, test and deploy.

**Trade-off:** Modules share one deployment and database. Maintain boundaries through code organization and dependency direction.

## ADR-002: PostgreSQL
**Decision:** Use PostgreSQL.

**Reason:** Relational integrity, foreign keys, unique constraints, check constraints, ACID transactions and row-level locking support the booking domain.

## ADR-003: Prisma 7
**Decision:** Use a stable Prisma 7 release for schema management, migrations and ordinary data access. Pin compatible Prisma packages to matching exact versions and commit package lockfiles. Do not use Prisma 8 release candidates.

**Reason:** Type safety and developer productivity.

**Trade-off:** Use parameterized raw SQL for PostgreSQL row locks where necessary. Understand the SQL and transaction semantics rather than treating the ORM as magic.

## ADR-004: Event row locking for booking
**Decision:** Lock the event row inside a transaction before checking and changing availability.

**Reason:** Serialize bookings for the same event and prevent overselling.

## ADR-005: Booking price snapshot
**Decision:** Store unit price and total price on each booking.

**Reason:** Historical bookings must not change when the event's current ticket price changes.

## ADR-006: Soft deletion
**Decision:** Soft-delete events and preserve their unique event codes permanently.

**Reason:** Preserve booking history and event context.

## ADR-007: No payment integration
**Decision:** Do not implement payments.

**Reason:** Payment processing is not in the supplied assessment requirements and would distract from the core booking and TDD requirements.

## ADR-008: Test pyramid
**Decision:** Unit tests for isolated rules, PostgreSQL integration tests for persistence/transactions, and focused frontend component tests.

**Reason:** Different test layers provide different confidence. Mocks cannot prove database concurrency behavior.

## ADR-009: Cookie-based JWT authentication
**Decision:** Store JWTs in Secure, HttpOnly cookies and protect state-changing requests against CSRF. Do not return tokens in JSON.

**Reason:** The browser must not be able to read the authentication token, and cookie authentication requires explicit CSRF protection.

## ADR-010: Separate PostgreSQL test database
**Decision:** Use a dedicated PostgreSQL database for integration and concurrency tests, configured separately from development.

**Reason:** Tests must exercise real PostgreSQL behavior without risking development data.

## ADR-011: Event discovery and search bounds
**Decision:** Upcoming listings exclude past and soft-deleted events but include sold-out events. Date and price search bounds are inclusive, and one-sided ranges are supported.

**Reason:** Users can discover sold-out events while the UI communicates that booking is unavailable; inclusive partial ranges make filters composable.

## ADR-012: Capacity cannot undercut confirmed bookings
**Decision:** Event capacity updates may not reduce `total_seats` below the ticket quantity in confirmed bookings. Recalculate remaining availability atomically.

**Reason:** Capacity changes must preserve existing booking commitments and seat-count integrity.

## ADR-013: Non-owner cancellation response
**Decision:** Return 404 when a user tries to cancel another user's booking.

**Reason:** Do not reveal whether another user's booking exists.

## ADR-014: Environment-based admin seed
**Decision:** Provision the initial admin through a seed using environment credentials; never commit real credentials.

**Reason:** Admin setup must be controlled and repeatable without adding a public privilege-escalation path.

## ADR-015: Historical booking prices
**Decision:** Store unit and total price snapshots on a booking and never change them after creation.

**Reason:** Later event price changes must not alter a booking's historical amount.

## ADR-016: Signed double-submit CSRF protection
**Decision:** Issue a signed, HttpOnly CSRF cookie and require its matching value in `X-CSRF-Token` on state-changing requests. Use a 32-byte cryptographically random base64url nonce signed with HMAC-SHA-256. `GET /api/auth/csrf` sets the cookie and returns the token in JSON for the frontend to hold in memory.

**Reason:** Cookie-based authentication is automatically attached by browsers, so state-changing requests need a verifiable anti-CSRF token.

## ADR-017: Authentication cookie and logout
**Decision:** Use a 15-minute JWT in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` in production. `POST /api/auth/logout` clears the cookie. Logout does not revoke a copied JWT before expiry.

**Reason:** Short expiry limits the lifetime of a stateless token while cookie clearing ends the browser's local session.

## ADR-018: Event search scope and calendar dates
**Decision:** Search only upcoming, non-deleted events. Interpret date-only filters in `Asia/Kolkata`; include both dates at the API level and use a start-inclusive, next-day-exclusive interval in database queries.

**Reason:** Search and upcoming listing share discovery scope, and local calendar dates have consistent boundaries independent of server timezone.

## Change control
Any proposed deviation should state:
- Existing decision.
- Reason for change.
- Benefits.
- Costs/risks.
- Requirements affected.
- Tests needed.
