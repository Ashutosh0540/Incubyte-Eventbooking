# Event Ticket Booking System

A full-stack event ticket booking application built for the Incubyte TDD Kata.

## Project status
Implementation has not started. This repository must be newly created for this assessment. Do not reuse code or history from a previous assessment repository.

## Technology stack
- Backend: Node.js, TypeScript, Express
- Database: PostgreSQL
- ORM and migrations: Prisma
- Frontend: React, TypeScript, Vite, Tailwind CSS
- Validation: Zod
- Authentication: JWT and bcrypt
- Backend tests: Vitest and Supertest
- Frontend tests: Vitest and React Testing Library

## Documentation map
Read these documents before implementation:
1. `PROJECT_BRIEF.md`
2. `REQUIREMENTS.md`
3. `ACCEPTANCE_CRITERIA.md`
4. `ARCHITECTURE.md`
5. `DATABASE_SCHEMA.md`
6. `BUSINESS_RULES.md`
7. `TRANSACTION_DESIGN.md`
8. `API_CONTRACTS.md`
9. `SECURITY.md`
10. `TDD_STRATEGY.md`
11. `CODING_STANDARDS.md`
12. `IMPLEMENTATION_PLAN.md`
13. `TASK_BREAKDOWN.md`
14. `CODEX_WORKFLOW.md`
15. `ARCHITECTURE_DECISIONS.md`
16. `AI_USAGE.md`
17. `SUBMISSION_CHECKLIST.md`

## Local setup
Setup commands, environment variables, migrations, test commands and run instructions must be updated to match the actual implementation. Do not document commands as working until they have been executed successfully.

## Core engineering principles
- Tests before implementation: Red-Green-Refactor.
- Keep a modular monolith; do not introduce microservices.
- Keep controllers thin and business rules in services.
- Use PostgreSQL constraints and transactions to protect data integrity.
- Never trust frontend authorization or validation alone.
- Make small, reviewable Git commits.
- Verify AI-generated code before accepting it.

## AI usage
See `AI_USAGE.md`. Preserve complete AI conversation exports in the repository's root `prompts/` directory exactly as required by the assessment.
