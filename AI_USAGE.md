# AI Usage

## Assessment requirement
The Incubyte assessment requires a README section titled exactly `My AI Usage`. It also requires complete AI chat histories to be placed in a root-level `prompts/` directory in the original exported format, without summarizing, editing or converting them. Redaction is allowed for credentials, personal information and local file paths.

For every commit where an AI tool was used, include the required co-author trailer at the end of the commit message, following the assessment's prescribed format.

## Tools used
- ChatGPT/Codex: reviewed the approved documentation, drafted and edited application code, wrote tests, and debugged test/build issues.
- Other AI tools: None.

## How AI was used
AI assistance covered implementation of the Prisma schema/migration, authentication and CSRF, event and booking services/routes, frontend flows, test cases, and documentation updates. Commands and actual test outcomes were checked in the local project. The developer must review every change and be able to explain it.

Do not claim AI wrote or tested code unless that actually happened.

## Developer responsibility
The developer is responsible for understanding, reviewing and verifying all submitted code. AI-generated code must not be accepted without inspection and tests.

## Reflection
- AI accelerated the first drafts of validation, security middleware, transaction flows, and frontend forms.
- The approved stack and modular-monolith architecture were retained. A high-severity transitive `effect` advisory in the pinned Prisma CLI was addressed with an exact `3.22.1` override while keeping Prisma at `7.10.1`.
- Verification caught a Prisma 7 CLI flag change, a missing dummy URL for mocked Prisma unit tests, and a frontend test cleanup/state leak. These were corrected and rechecked.
- Failing tests exposed absent routes and CSRF/login behavior before implementation in several slices. Some event-management and integration cases still lack executable evidence; the PostgreSQL integration suite cannot run until a separate database is available.
- Before submission, review the code and complete a real PostgreSQL run; do not treat this reflection as evidence that the database-dependent work has been verified.

## Prompt history
Create a root-level `prompts/` directory and preserve every session used for this assessment in the exact original export format. Do not store only selected prompts or summaries. Verify all sessions are included before submission.

The directory exists, but this assistant cannot export the complete platform conversation history. The user must add the original session exports before submission; no history export is claimed here.
