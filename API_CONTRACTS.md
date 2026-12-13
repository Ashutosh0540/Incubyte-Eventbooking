# REST API Contracts

Base path: `/api`. JSON request and response bodies. Authentication uses a signed short-lived JWT in a cookie named `access_token`. The cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production, with a `/api` path and a 15-minute lifetime. Protected browser requests include the cookie. State-changing requests must include the signed double-submit CSRF value in the `X-CSRF-Token` header, matching the `csrf_token` cookie. Do not return the JWT in JSON.

## Response conventions

Success:
```json
{
  "success": true,
  "data": {}
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Only 1 seat is available."
  }
}
```

Do not expose stack traces, SQL details, password hashes or secrets.

## Authentication

### GET `/api/auth/csrf`
Sets or refreshes a signed, HttpOnly `csrf_token` cookie used to protect login, registration and other state-changing requests. Response `200` returns the CSRF value in JSON so the frontend can retain it in memory and send it in `X-CSRF-Token`; the browser also sends the matching cookie. The CSRF cookie uses `SameSite=Lax`, is `Secure` in production, has a `/api` path and a 15-minute lifetime.
```json
{
  "success": true,
  "data": {
    "csrfToken": "signed-csrf-token"
  }
}
```

### POST `/api/auth/register`
Request:
```json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "SecurePass123"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Example User",
    "email": "user@example.com",
    "role": "USER"
  }
}
```
Never accept a caller-selected role from public registration. Never return password hash.

### POST `/api/auth/login`
Request:
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```
Response `200` sets the `access_token` cookie with the authentication cookie attributes defined above. The JSON response contains the user but not the token:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "name": "Example User",
      "role": "USER"
    }
  }
}
```

### GET `/api/auth/me`
Requires a valid authentication cookie. Returns the current user's safe profile from the database; the server rechecks the role rather than trusting a role claim in the JWT. The SPA uses this endpoint to restore session state after a page reload.
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "name": "Example User",
      "email": "user@example.com",
      "role": "USER"
    }
  }
}
```

### POST `/api/auth/logout`
Requires valid CSRF protection. Clears the `access_token` cookie using the same cookie name, path and attributes used when setting it. Response `204` has no body. Logout is stateless: a copied JWT remains valid until its 15-minute expiry; clearing the browser cookie does not revoke a token already copied by an attacker.

## Events

### GET `/api/events`
Returns upcoming, non-deleted events, including sold-out events. Past events are excluded. The frontend disables booking when `availableSeats` is zero. Define and document pagination if implemented; pagination is an optional improvement.

### GET `/api/events/search`
Returns upcoming, non-deleted events only, using the same event scope as `GET /api/events`; sold-out events remain in results.
Supported query parameters:
- `name`
- `venue`
- `category`
- `startDate`
- `endDate`
- `minPrice`
- `maxPrice`

Example:
`GET /api/events/search?name=music&category=CONCERT&minPrice=100&maxPrice=1000`

Date-only values use `YYYY-MM-DD` and are interpreted in `Asia/Kolkata`. Date bounds are inclusive to users: implement `startsAt >=` the start of `startDate`, and `startsAt <` the start of the calendar day after `endDate`, with both instants converted to UTC for querying. Either date bound can be omitted. Price bounds are also inclusive; `minPrice` and `maxPrice` can be supplied independently. Reject malformed bounds and reversed ranges.

### POST `/api/events` — ADMIN
Request:
```json
{
  "eventCode": "CONCERT-001",
  "name": "Summer Music Festival",
  "venue": "Delhi Stadium",
  "category": "CONCERT",
  "startsAt": "2027-02-15T18:00:00+05:30",
  "ticketPrice": "999.00",
  "totalSeats": 500
}
```
Response `201`: event representation including `id`, `totalSeats` and `availableSeats` (initially equal).

### PUT `/api/events/:id` — ADMIN
Accept only explicitly editable event fields. Do not allow direct client mutation of available seats. Validate uniqueness and capacity invariants.

### DELETE `/api/events/:id` — ADMIN
Soft-delete the event by setting `deleted_at`. Preserve bookings and reserve its event code permanently. Return `200` with a success message or `204`.

### POST `/api/events/:id/add-seats` — ADMIN
Request:
```json
{ "seats": 50 }
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "totalSeats": 550,
    "availableSeats": 540
  }
}
```
This example assumes 10 tickets were booked before adding 50 seats.

## Bookings

### POST `/api/events/:id/book` — authenticated
Request:
```json
{ "tickets": 2 }
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "bookingId": "uuid",
    "eventId": "uuid",
    "tickets": 2,
    "unitPrice": "999.00",
    "totalPrice": "1998.00",
    "status": "CONFIRMED",
    "bookedAt": "2027-01-01T10:00:00.000Z"
  }
}
```

### GET `/api/bookings/me` — authenticated
Returns only the authenticated user's bookings. Include enough event information for the UI and preserve cancelled booking history.

### POST `/api/bookings/:id/cancel` — authenticated
Response `200`:
```json
{
  "success": true,
  "data": {
    "bookingId": "uuid",
    "status": "CANCELLED",
    "ticketsReturned": 2
  }
}
```

## Status codes
- `200`: successful read/update/cancel.
- `201`: successful creation.
- `204`: successful deletion with no response body, if chosen.
- `400`: malformed input or validation failure.
- `401`: missing/invalid/expired authentication.
- `403`: authenticated but not authorized for an admin-only operation, or CSRF validation failed.
- `404`: resource not found.
- `409`: duplicate event code, insufficient seats, already cancelled or conflicting state.
- `500`: unexpected server failure.

An attempt to cancel another user's booking returns `404`, the same as an unknown booking, so the API does not reveal whether the booking exists.
