## 1. AI Request Planning

- [x] 1.1 Add a Gemini prompt builder that uses endpoint, method, linked schema, required fields, formats, constraints, and auth context.
- [x] 1.2 Generate AI request payloads, endpoint summary, expected response summary, and payload reasoning for write methods.
- [x] 1.3 Keep schema as the source of truth for request shape and use AI only for reasoning and value generation.

## 2. Risk and Retry Control

- [x] 2.1 Add mutation and destructive endpoint detection before execution.
- [x] 2.2 Add explicit warning flow for destructive endpoints, especially `DELETE`.
- [x] 2.3 Add bounded retry logic for validation-style failures using AI-guided payload correction.
- [x] 2.4 Ensure retry only runs when the error is interpretable and safe to retry.

## 3. DevTool Rendering

- [x] 3.1 Add CLI rendering sections for `AI Analysis`, `REQUEST`, `RESPONSE`, `HEADERS`, `STATUS`, and `TIMING`.
- [x] 3.2 Render request method, path, selected headers, and body in a Postman-like terminal layout.
- [x] 3.3 Render response status, timing, headers, and body in the same structured layout.
- [x] 3.4 Keep output readable for large payloads and responses by truncating or summarizing where needed.

## 4. Integration and Verification

- [x] 4.1 Integrate the AI DevTool flow into the existing `send` command without breaking `init`-based auth reuse.
- [x] 4.2 Add tests for schema-aware Gemini prompting and reasoning output.
- [x] 4.3 Add tests for mutation warnings, validation retry, and structured request/response rendering.
- [x] 4.4 Run build and targeted send verification for `POST`, `PUT`, and `DELETE` flows with AI-enabled request generation.
