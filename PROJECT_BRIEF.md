# Project Brief

## Objective
Build a full-stack Event Ticket Booking System that allows users to register, authenticate, discover upcoming events, search events, book tickets, view their bookings and cancel eligible bookings. Admin users can manage events and add seats.

## Assessment context
This project is based on the Incubyte TDD Kata: Event Ticket Booking System. The assessment evaluates API development, database management, frontend implementation, testing, Git practices, clean code and responsible AI usage.

## Users and roles
- `USER`: can browse events, book tickets, view their own bookings and cancel their own eligible bookings.
- `ADMIN`: can perform all event-management operations. Admin users may also use ordinary user capabilities unless a deliberate policy says otherwise.

## In scope
- Registration and login.
- JWT-protected API endpoints.
- Admin-only event create, update, delete and add-seats operations.
- Upcoming event listing and event search.
- Booking and cancellation.
- Persistent relational storage.
- React single-page application.
- Automated tests demonstrating TDD and important business behavior.
- README, test report, screenshots and AI usage documentation.

## Out of scope unless explicitly approved
- Payment processing or refunds.
- Seat maps and assigned seating.
- Ticket QR codes.
- Email/SMS notifications.
- Waitlists.
- Distributed systems, microservices, message brokers and caching infrastructure.
- Production-scale load engineering.

## Design principles
1. Correctness before visual polish.
2. Simple architecture before abstractions.
3. Database integrity as a first-class concern.
4. Test business behavior, especially failure paths.
5. Every important decision should be explainable in an interview.

## Assumptions to make explicit
- Ticket price is a non-negative monetary amount.
- Event start time is stored as a timezone-aware timestamp.
- Events are not bookable at or after their start time.
- Booking status is `CONFIRMED` or `CANCELLED`.
- No payment workflow is required by the assessment.
- Event deletion must not destroy booking history. Prefer soft deletion or a documented restriction on deleting events with bookings.
- Admin provisioning must be controlled; public registration must never allow a caller to choose the ADMIN role.
