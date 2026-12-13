# Acceptance Criteria

Use this as a verification checklist. A feature is not complete merely because its endpoint exists.

## Authentication
- [ ] Valid registration creates a user.
- [ ] Duplicate email is rejected.
- [ ] Password is stored as a hash, never plaintext.
- [ ] Login with valid credentials sets a signed JWT in a Secure, HttpOnly cookie and does not return it in JSON.
- [ ] JWT cookie uses `SameSite=Lax` and a 15-minute lifetime; it is Secure in production.
- [ ] CSRF bootstrap sets a signed HttpOnly double-submit cookie and returns its token; state-changing requests validate the matching `X-CSRF-Token` header.
- [ ] Logout clears the authentication cookie and documents that a copied JWT remains valid until expiry.
- [ ] Invalid credentials are rejected without revealing which credential was wrong.
- [ ] Protected endpoints reject missing, invalid and expired tokens.
- [ ] State-changing cookie-authenticated requests without valid CSRF protection are rejected.
- [ ] Public registration cannot assign ADMIN role.

## Event management
- [ ] Admin can create an event with valid fields.
- [ ] Non-admin cannot create, update, delete or add seats.
- [ ] Duplicate event code is rejected on create and update.
- [ ] Upcoming listing excludes past and soft-deleted events, and includes sold-out events.
- [ ] Search returns upcoming, non-deleted events only and supports name, venue, category, inclusive date and price ranges, and one-sided ranges.
- [ ] Date-only search filters use Asia/Kolkata and translate an inclusive end date to an exclusive next-day boundary.
- [ ] Adding a positive seat quantity increases total and available seats by that quantity.
- [ ] Invalid seat quantities do not mutate the event.
- [ ] Event update cannot make available seats exceed total seats or reduce capacity below the tickets in confirmed bookings.
- [ ] Soft deletion preserves booking history and permanently reserves the event code.

## Booking
- [ ] A valid booking creates a CONFIRMED booking.
- [ ] Available seats decrease by exactly the requested quantity.
- [ ] Total price equals the price snapshot multiplied by ticket quantity.
- [ ] Changing an event's ticket price never changes historical booking prices.
- [ ] Zero, negative, decimal, missing and non-numeric ticket quantities are rejected.
- [ ] Insufficient availability is rejected without changing seats.
- [ ] A past or already-started event cannot be booked.
- [ ] Two concurrent requests for the final seat result in exactly one successful booking.
- [ ] If booking creation fails, the seat decrement rolls back.

## Cancellation
- [ ] Owner can cancel a confirmed booking before event start.
- [ ] Another user cannot cancel the booking and receives 404.
- [ ] Cancelled booking cannot be cancelled again.
- [ ] Booking cannot be cancelled at or after event start.
- [ ] Successful cancellation restores exactly the booking ticket quantity.
- [ ] Concurrent cancellation attempts restore seats exactly once.

## Frontend
- [ ] Registration and login work against the API.
- [ ] Upcoming events display meaningful loading, empty and error states.
- [ ] Search/filter controls work.
- [ ] Book control is disabled for sold-out or started events.
- [ ] Booking submission prevents accidental duplicate clicks.
- [ ] My Bookings displays the authenticated user's bookings only.
- [ ] Cancel control is shown only where cancellation is eligible; backend still enforces the rule.
- [ ] Admin controls are role-aware; backend still enforces authorization.
- [ ] Sold-out upcoming events remain visible with booking disabled.

## Submission
- [ ] Fresh repository and correct first-commit timing.
- [ ] Meaningful TDD commits.
- [ ] Tests run from documented commands.
- [ ] Integration tests use a separate PostgreSQL test database.
- [ ] README setup instructions are verified.
- [ ] Screenshots included.
- [ ] `My AI Usage` section included.
- [ ] Complete AI histories retained under `prompts/`.
- [ ] AI co-author trailers included where required.
- [ ] Test report included.
