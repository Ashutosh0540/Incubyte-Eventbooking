# Security

## Authentication
- Hash passwords with bcrypt; never store plaintext passwords.
- Verify JWT signature, expiry and required claims.
- Use a strong secret from environment configuration.
- Never commit secrets.
- Keep token lifetime limited and document the chosen expiry.
- Do not log passwords or access tokens.
- Store the JWT in an `access_token` cookie with `HttpOnly`, `SameSite=Lax`, `Secure` in production, a `/api` path, and a 15-minute lifetime. Do not expose it in response JSON or browser-readable storage.
- Require a signed double-submit CSRF cookie for state-changing cookie-authenticated requests. `GET /api/auth/csrf` sets the HttpOnly `csrf_token` cookie and returns the matching token in JSON; the frontend retains that value in memory and sends it in `X-CSRF-Token`. Verify the cookie/header match and signature server-side.
- Format the signed token as a 32-byte cryptographically random base64url nonce and an HMAC-SHA-256 signature over that nonce, also base64url encoded. Compare cookie and header values in constant time and verify the signature with the CSRF secret.
- The `csrf_token` cookie uses `SameSite=Lax`, is `Secure` in production, and has a `/api` path and 15-minute lifetime.
- Use a dedicated CSRF signing secret from environment configuration; never commit it. Reject state-changing requests with a missing, mismatched or invalid CSRF token, including login, registration and logout.
- Clear the authentication cookie on logout using the same cookie attributes. Logout does not revoke an already issued JWT; it remains usable until its short expiry.

## Authorization
- Authentication middleware establishes the user identity from the verified token.
- Admin middleware checks the server-side role.
- Public registration always creates USER.
- Never trust userId or role supplied in request bodies.
- Booking history query must be scoped to authenticated user.
- Cancellation must verify ownership in the service/database operation.
- Frontend route guards are UX only; backend authorization is authoritative.

## Input validation
- Validate every request body, path parameter and query parameter with Zod.
- Reject non-integer, zero and negative ticket quantities.
- Validate event dates and price ranges.
- Enforce reasonable string lengths.
- Use Prisma parameterized queries; never interpolate raw user input into SQL.

## HTTP and browser security
- Configure CORS to allow only the expected frontend origin(s) and credentials; never use a wildcard origin with credentialed cookies.
- Deploy the frontend and API on the same site so `SameSite=Lax` cookies are sent with credentialed browser API requests.
- Use Helmet or equivalent secure headers.
- Apply basic rate limiting to authentication endpoints.
- Use `credentials: include` on browser API requests that rely on the auth cookie.
- `SameSite=Lax` is defense in depth, not a substitute for CSRF validation.
- Do not render untrusted user content as raw HTML.

## Data protection
- Return explicit response DTOs; never serialize database user records blindly.
- Never return password_hash.
- Avoid exposing internal exception details.
- Use environment variables for database URL and JWT secret.
- Provide `.env.example` with placeholders only.

## Admin provisioning
- Create the initial admin through a seed that reads credentials from environment variables. Never commit real credentials; keep only placeholders in `.env.example`.
- Do not expose a public endpoint that lets users promote themselves.

## Test database
- Use a separate PostgreSQL database for tests, configured with `TEST_DATABASE_URL`.
- Keep test credentials out of version control and ensure test scripts cannot target the development database.

## Operational basics
- Use HTTPS in deployed environments.
- Keep dependencies updated.
- Log useful operational errors without logging credentials or sensitive tokens.
