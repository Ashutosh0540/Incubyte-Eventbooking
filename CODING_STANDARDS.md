# Coding Standards

## General
- TypeScript strict mode.
- Prefer explicit types at public boundaries.
- Avoid `any`; use `unknown` and narrow safely when needed.
- Use meaningful names that express domain intent.
- Keep functions small and focused.
- Prefer early returns over deeply nested conditionals.
- Avoid duplicated business rules.
- Do not add abstractions without a demonstrated need.
- Comments should explain why, not restate what the code says.

## Separation of concerns
- Routes define endpoints and middleware.
- Controllers translate HTTP input/output.
- Services implement use cases and business rules.
- Repositories encapsulate non-trivial persistence operations.
- Validation schemas validate external input.
- Shared error types represent expected domain failures.

## SOLID in practice
- SRP: each module/function has one clear reason to change.
- OCP: extend behavior through focused composition rather than editing unrelated code.
- LSP: implementations must preserve contracts where substitutable implementations exist.
- ISP: keep interfaces small and client-focused.
- DIP: introduce abstractions at genuine boundaries; do not create ceremonial interfaces for every class.

## Error handling
- Use typed/domain errors for expected failures.
- Centralize HTTP error mapping.
- Do not swallow exceptions.
- Do not expose stack traces in production responses.
- Ensure transaction errors trigger rollback.

## Data and money
- Use Prisma Decimal / PostgreSQL NUMERIC for money.
- Store timestamps in UTC-aware form.
- Use consistent API date serialization.
- Do not mutate database entities directly from unvalidated request objects.
- Return explicit DTOs.

## Git
- Make small commits with descriptive conventional-style messages.
- Preserve truthful Red-Green-Refactor history.
- Add the required AI co-author trailer to commits where AI was used.
- Never rewrite history to fabricate TDD evidence.
