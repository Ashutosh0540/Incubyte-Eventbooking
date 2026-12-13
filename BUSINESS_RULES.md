# Business Rules

## Event rules
1. Event code must be unique.
2. Required event fields must be present and valid.
3. Ticket price cannot be negative.
4. Seat counts cannot be negative.
5. Available seats cannot exceed total seats.
6. An event is bookable only if it exists, is not deleted, has not started and has enough available seats.
7. An event is considered started when `starts_at <= current time`.
8. Event updates must not set `total_seats` below the sum of tickets in CONFIRMED bookings. When total capacity changes, available seats must be recalculated atomically as total seats minus confirmed tickets; clients cannot set available seats directly.
9. Adding N seats requires an integer N >= 1 and increases both total and available seats by N.
10. Do not permit deletion to erase booking history.
11. Upcoming listings exclude past and deleted events, but include sold-out upcoming events. Sold-out events are visible with booking disabled.
12. Soft deletion does not release an event code; the code remains reserved.

## Booking rules
1. Ticket quantity must be an integer >= 1.
2. Ticket quantity must be <= current available seats.
3. Booking must be rejected at or after event start.
4. Booking must be rejected for deleted or missing events.
5. Each successful booking belongs to the authenticated user and event.
6. Booking stores ticket quantity, unit-price snapshot, total-price snapshot, booking timestamp and status.
7. Initial status is `CONFIRMED`.
8. Seat deduction and booking creation are one atomic operation.
9. Invalid or failed bookings must not change availability.

## Cancellation rules
1. Only the booking owner may cancel.
2. Only a `CONFIRMED` booking may be cancelled.
3. Cancellation is allowed only before event start.
4. Cancellation changes status to `CANCELLED`.
5. Cancellation restores exactly the ticket quantity from that booking.
6. Status change and seat restoration are one atomic operation.
7. Repeated or concurrent cancellation must not restore seats twice.

## Authorization
- Public users can register and log in.
- Any authenticated user can use user booking capabilities.
- Only ADMIN can create, update, delete or add seats.
- Never accept a public request's role field as authority to create an admin.
- The server must derive user identity from the verified token, not from a userId supplied in the request body.

## Search rules
Support optional filters:
- name (case-insensitive partial match is acceptable)
- venue (case-insensitive partial match is acceptable)
- category
- start/end date range
- minimum/maximum price

Search returns upcoming, non-deleted events only, including sold-out events. Date-only filters use `YYYY-MM-DD` in `Asia/Kolkata`. Date bounds are inclusive to the user: `startDate` means event start at or after local midnight that day; `endDate` includes that whole local calendar day and is implemented as an exclusive upper bound at midnight the following day. Convert those boundaries to UTC for database queries. Either date bound may be omitted. Price bounds are inclusive, and either price bound may be omitted. Reject malformed bounds and reversed ranges. Use parameterized queries through Prisma.

## Edge cases
- Empty search results.
- Start and end date supplied in reverse order.
- Only one bound of a date or price range supplied.
- Event starts while a request is in progress.
- Event price changes during booking.
- Event is deleted while a booking is being attempted.
- Admin adds seats while bookings are occurring.
- Two users compete for the final seat.
- Two cancellation requests target the same booking.
- Admin reduces event capacity while bookings or cancellations are in progress.
