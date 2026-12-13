# Transaction Design: Booking and Cancellation

This document defines the most important consistency boundary in the application.

## Why transactions are required
A booking changes at least two related records:
1. Decrease Event.available_seats.
2. Insert Booking.

Both operations must commit together or roll back together. Cancellation similarly changes booking status and restores seats atomically.

## Booking strategy
Use a PostgreSQL transaction and pessimistic row lock on the event row (`SELECT ... FOR UPDATE`).

### Booking sequence
1. Validate request shape: tickets is an integer >= 1.
2. Begin transaction.
3. Select the event row by ID using `FOR UPDATE`.
4. Verify event exists, is not deleted and has not started.
5. Verify available seats >= requested tickets.
6. Snapshot the current ticket price.
7. Decrement available seats.
8. Insert CONFIRMED booking with user, event, quantity, unit price and total price.
9. Commit.
10. If any operation fails, roll back all changes.

The event row lock serializes competing bookings for the same event. A second transaction waits and then reads the committed availability.

## Cancellation strategy
1. Validate booking ID.
2. Begin transaction.
3. Lock booking row using `FOR UPDATE`.
4. Verify booking exists.
5. Verify authenticated user owns the booking.
6. Verify status is CONFIRMED.
7. Lock associated event row using `FOR UPDATE`.
8. Verify event has not started.
9. Mark booking CANCELLED and set cancelled_at.
10. Increment event.available_seats by booking.tickets.
11. Commit.
12. On failure, roll back.

## Lock ordering
For workflows that lock multiple records, use a consistent ordering policy. Cancellation locks Booking then Event. Booking, event updates, soft deletion and seat additions lock the Event row before validating or changing event capacity/state. Avoid introducing another workflow that locks Booking then Event in reverse order. If a future operation must lock multiple events, lock them in sorted ID order.

## Capacity protection
Database CHECK constraints must reject negative availability and availability greater than total capacity. Transactions protect multi-row business operations; constraints provide a final integrity boundary.

When an admin changes `total_seats`, lock the Event row, count its CONFIRMED booking tickets, reject a capacity below that count, and set `available_seats = total_seats - confirmed ticket count` atomically. The event lock serializes this operation with booking and cancellation. The confirmed-ticket count spans rows and cannot be enforced by a simple CHECK constraint.

## Price handling
Read and snapshot ticket price while holding the event lock. Use Decimal arithmetic. The booking total is the snapshot unit price multiplied by the integer quantity.

## Admin seat additions
Perform seat addition in a transaction or a single atomic update:
- total_seats += N
- available_seats += N
Require integer N >= 1.
Lock the event row if using a read-validate-write sequence.

## Prisma implementation notes
- Use `prisma.$transaction(async tx => ...)`.
- Use parameterized `$queryRaw` tagged templates for `SELECT ... FOR UPDATE`.
- Do not concatenate SQL strings with user input.
- Ensure raw SQL table and column names match actual migration names.
- Use Decimal operations supported by Prisma Decimal; do not coerce monetary values to JS `number`.
- Keep transaction callbacks short. Do not call external APIs inside a database transaction.
- Translate known domain failures into appropriate HTTP errors outside the persistence layer.

## Required integration tests
- Booking success reduces availability and creates booking.
- Insufficient seats changes neither table.
- Booking insert failure rolls back seat decrement.
- Concurrent requests for the final seat: exactly one succeeds.
- Owner cancellation restores seats and changes status.
- Non-owner cancellation changes nothing.
- Double cancellation restores seats once.
- Concurrent cancellation attempts restore seats once.
- Cancellation at/after event start is rejected.
- Event capacity cannot be reduced below confirmed ticket count, and remaining availability is recalculated correctly.
- Soft deletion preserves bookings and does not release the unique event code.
