# Requirements

## Mandatory assessment requirements

### Backend
- Use an allowed backend technology. This project uses Node.js/TypeScript with Express.
- Connect to a persistent database. In-memory-only storage is not acceptable.
- Register and log in users.
- Use token-based authentication.
- Implement:
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `GET /api/auth/csrf` — sets or refreshes the browser CSRF cookie
  - `POST /api/auth/logout` — clears the authentication cookie
  - `POST /api/events` — admin only
  - `GET /api/events` — upcoming events
  - `GET /api/events/search`
  - `PUT /api/events/:id` — admin only
  - `DELETE /api/events/:id` — admin only
  - `POST /api/events/:id/book`
  - `POST /api/events/:id/add-seats` — admin only
  - `GET /api/bookings/me`
  - `POST /api/bookings/:id/cancel`
- Event fields: unique ID, unique event code, name, venue, category, date/time, ticket price and available seats.
- Store every successful booking with user, event, ticket count, total price, booking timestamp and status.

### Frontend
- React SPA using HTML5, CSS3 and Tailwind.
- Registration and login forms.
- Upcoming-events dashboard.
- Event search and filters.
- Booking quantity selection.
- Disable booking for sold-out or already-started events.
- My Bookings page.
- Cancellation where allowed.
- Admin UI for event create, update, delete and add seats.
- Responsive and usable design.

### Process and deliverables
- Demonstrate Red-Green-Refactor in Git history, especially backend.
- Clean, readable and maintainable code.
- Frequent descriptive Git commits.
- AI co-author trailer on every commit where AI was used, using the assessment's required format.
- README section titled exactly `My AI Usage`.
- Complete AI chat histories in root `prompts/`; do not summarize, edit or convert exported history.
- Test report.
- Screenshots.
- Fresh repository; first commit must be dated after receipt of the assessment.
- Public Git repository or verified Git bundle.

## Business rules from the assessment
- Event codes are unique. Duplicate create/update requests must be rejected clearly.
- Ticket count must be a whole number >= 1.
- Requested tickets must not exceed available seats.
- Invalid booking requests must not change availability.
- Past or already-started events cannot be booked.
- Booking records store price at booking time and total price.
- Only the booking owner can cancel.
- Cancellation is allowed only before event start.
- Cancellation marks the booking cancelled and restores its tickets.
- A booking cannot be cancelled twice.

## Optional improvements
- Live deployment.
- CI/CD.
- Pagination.
- OpenAPI/Swagger documentation.
- Rate limiting and additional observability.
- Accessibility refinements beyond basic usability.

Do not allow optional improvements to delay mandatory correctness.
