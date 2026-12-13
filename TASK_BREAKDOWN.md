# Task Breakdown

Work in small tasks. Each task should have a clear test and a verifiable outcome.

## T0 — Repository and tooling
- [ ] Create a fresh repository.
- [ ] Initialize backend TypeScript/Express.
- [ ] Initialize frontend React/Vite/Tailwind.
- [ ] Configure formatting/linting only if time permits.
- [ ] Add `.env.example` and `.gitignore`.
- [ ] Make initial truthful commit.

## T1 — Database foundation
- [ ] Define User, Event and Booking models.
- [ ] Define enums and relations.
- [ ] Add unique and check constraints.
- [ ] Create migration.
- [ ] Verify migration against PostgreSQL.

## T2 — Authentication
- [ ] Write registration tests.
- [ ] Implement registration with bcrypt.
- [ ] Write login tests.
- [ ] Implement login and set a 15-minute JWT in the HttpOnly authentication cookie.
- [ ] Test the CSRF bootstrap endpoint and signed double-submit cookie/header validation.
- [ ] Implement the `X-CSRF-Token` check for state-changing requests, including register and login.
- [ ] Test logout clears the authentication cookie and implement `POST /api/auth/logout`.
- [ ] Document stateless logout revocation limits and test JWT expiry behavior.
- [ ] Add authenticate middleware.
- [ ] Add admin middleware.
- [ ] Test public registration cannot create ADMIN.

## T3 — Event management
- [ ] Write event creation tests.
- [ ] Implement admin event creation.
- [ ] Write upcoming list tests.
- [ ] Implement upcoming listing.
- [ ] Write search tests for name, venue, category, date and price.
- [ ] Implement validated search.
- [ ] Write update tests including duplicate code.
- [ ] Implement update.
- [ ] Write delete/history tests.
- [ ] Implement safe deletion.
- [ ] Write add-seat tests.
- [ ] Implement atomic seat addition.

## T4 — Booking
- [ ] Write ticket quantity validation tests.
- [ ] Write past-event and insufficient-seat tests.
- [ ] Write successful booking test.
- [ ] Implement transaction and row lock.
- [ ] Snapshot price and calculate Decimal total.
- [ ] Test rollback on insert failure.
- [ ] Test two concurrent final-seat requests.

## T5 — Cancellation
- [ ] Write owner cancellation test.
- [ ] Write non-owner test.
- [ ] Write double cancellation test.
- [ ] Write after-start test.
- [ ] Implement transaction, locks and seat restoration.
- [ ] Test concurrent cancellation.

## T6 — Frontend
- [ ] Registration and login forms.
- [ ] API client and authentication state.
- [ ] Upcoming event list.
- [ ] Search/filter UI.
- [ ] Booking quantity UI.
- [ ] My Bookings.
- [ ] Cancellation.
- [ ] Admin event forms.
- [ ] Loading, empty and error states.
- [ ] Responsive layout.

## T7 — Submission
- [ ] Run backend tests.
- [ ] Run frontend tests.
- [ ] Verify manual end-to-end flow.
- [ ] Capture screenshots.
- [ ] Write README setup steps.
- [ ] Add `My AI Usage`.
- [ ] Export complete AI history to `prompts/`.
- [ ] Verify AI co-author trailers.
- [ ] Generate test report.
- [ ] Verify public repository or Git bundle.
