# Database Schema

Use PostgreSQL with Prisma migrations. Use UUID primary keys and timezone-aware timestamps (`timestamptz`).

## User
| Field | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR | NOT NULL |
| email | VARCHAR | NOT NULL, UNIQUE; normalize consistently |
| password_hash | VARCHAR | NOT NULL |
| role | ENUM(USER, ADMIN) | NOT NULL, default USER |
| created_at | TIMESTAMPTZ | NOT NULL, default now |
| updated_at | TIMESTAMPTZ | NOT NULL, updated automatically |

## Event
| Field | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| event_code | VARCHAR | NOT NULL, UNIQUE; remains reserved after soft deletion |
| name | VARCHAR | NOT NULL |
| venue | VARCHAR | NOT NULL |
| category | VARCHAR or ENUM | NOT NULL |
| starts_at | TIMESTAMPTZ | NOT NULL |
| ticket_price | NUMERIC(12,2) | NOT NULL, >= 0 |
| total_seats | INTEGER | NOT NULL, >= 0 |
| available_seats | INTEGER | NOT NULL, >= 0 and <= total_seats |
| deleted_at | TIMESTAMPTZ | nullable; soft deletion |
| created_at | TIMESTAMPTZ | NOT NULL, default now |
| updated_at | TIMESTAMPTZ | NOT NULL |

## Booking
| Field | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK to User.id, NOT NULL |
| event_id | UUID | FK to Event.id, NOT NULL |
| tickets | INTEGER | NOT NULL, >= 1 |
| unit_price | NUMERIC(12,2) | NOT NULL, >= 0 |
| total_price | NUMERIC(14,2) | NOT NULL, >= 0 |
| status | ENUM(CONFIRMED, CANCELLED) | NOT NULL |
| booked_at | TIMESTAMPTZ | NOT NULL, default now |
| cancelled_at | TIMESTAMPTZ | nullable |

## Relationships
- User 1:N Booking.
- Event 1:N Booking.
- Every booking belongs to exactly one user and one event.

## Important constraints
- Unique user email.
- Unique event code.
- Foreign keys for booking user and event.
- `tickets >= 1`.
- `ticket_price >= 0`.
- `total_price >= 0`.
- `available_seats >= 0`.
- `available_seats <= total_seats`.

Use database CHECK constraints in migrations if the Prisma schema cannot express the required constraint directly.

## Capacity invariant
`available_seats` is the remaining capacity. `total_seats` is the total capacity after all admin seat additions. Booking reduces only available seats. Adding N seats increases both total and available seats by N.

The number of confirmed tickets is the sum of `tickets` for CONFIRMED bookings for the event. An event update must not set `total_seats` below that number. When total capacity changes, calculate `available_seats` as `total_seats - confirmed tickets` in the same transaction; clients cannot write `available_seats` directly. Coordinate capacity changes with booking and cancellation through the event row lock. A cross-table confirmed-ticket invariant is maintained transactionally because a row CHECK constraint cannot enforce it.

## Historical price
Store `unit_price` and `total_price` on Booking. Never recalculate historical bookings from the current Event.ticket_price.

## Deletion policy
Soft-delete events (`deleted_at`). Do not cascade-delete bookings. Exclude deleted events from discovery and booking. Preserve event details needed to interpret booking history. The unique event code remains reserved after deletion and cannot be reused.

## Database environments
Use separate PostgreSQL databases for development and tests. Configure distinct `DATABASE_URL` and `TEST_DATABASE_URL` values; integration and concurrency tests must use only the test database. Never point test setup at the development or submission database.

## Money
Use PostgreSQL NUMERIC and Prisma Decimal. Do not use JavaScript floating-point arithmetic for money. Convert Decimal values to strings in JSON responses if necessary.

## Indexes
Consider indexes for:
- `events.starts_at`
- `events.category`
- `events.ticket_price`
- `bookings.user_id`
- `bookings.event_id`
- `bookings.status`

Add indexes based on query patterns; avoid speculative over-indexing.
