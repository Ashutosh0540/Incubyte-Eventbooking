# AI Usage

## Assessment requirement
The Incubyte assessment requires a README section titled exactly `My AI Usage`. It also requires complete AI chat histories to be placed in a root-level `prompts/` directory in the original exported format, without summarizing, editing or converting them. Redaction is allowed for credentials, personal information and local file paths.

For every commit where an AI tool was used, include the required co-author trailer at the end of the commit message, following the assessment's prescribed format.

## Tools used
Fill this section truthfully:
- ChatGPT: [describe actual use]
- Codex: [describe actual use]
- Other tools: [describe actual use or write None]

## How AI was used
Describe actual assistance, for example:
- Exploring architecture alternatives.
- Drafting test scenarios.
- Reviewing edge cases.
- Explaining database locking and transaction behavior.
- Reviewing implementation for maintainability and security.
- Debugging test failures.

Do not claim AI wrote or tested code unless that actually happened.

## Developer responsibility
The developer is responsible for understanding, reviewing and verifying all submitted code. AI-generated code must not be accepted without inspection and tests.

## Reflection
Complete after implementation:
- What did AI accelerate?
- What suggestions were rejected and why?
- What defects or incorrect assumptions were found?
- How did TDD help verify AI-assisted code?
- What would you do differently next time?

## Prompt history
Create a root-level `prompts/` directory and preserve every session used for this assessment in the exact original export format. Do not store only selected prompts or summaries. Verify all sessions are included before submission.
