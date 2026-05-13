## 1. Output Simplification

- [x] 1.1 Remove header and timing rendering from the default `send` output.
- [x] 1.2 Remove box-style ASCII panel rendering and replace it with plain structured sections.
- [x] 1.3 Limit default output to `AI Analysis`, `Request`, `Response`, and `Status`.
- [x] 1.4 Ensure failure output is concise and highlights the server response clearly.

## 2. Real AI Analysis

- [x] 2.1 Remove hardcoded fallback text that is currently shown as `AI Analysis`.
- [x] 2.2 Only render `AI Analysis` when Gemini actually returns reasoning content.
- [x] 2.3 Add explicit non-AI labeling when fallback payload generation is used.

## 3. AI Request Generation

- [x] 3.1 Replace hardcoded write payload generation as the primary path with Gemini-based generation.
- [x] 3.2 Feed Gemini with linked schema context including required fields, types, formats, and constraints.
- [x] 3.3 Feed Gemini with relevant internal source snippets for the endpoint flow.
- [x] 3.4 Keep schema as the structural guardrail and strip unknown fields from Gemini output.

## 4. Verification

- [x] 4.1 Update tests to verify concise default output without headers, timing, or box panels.
- [x] 4.2 Add tests to verify `AI Analysis` is only shown when Gemini actually returns reasoning.
- [x] 4.3 Add tests to verify write request payloads are primarily generated from Gemini with schema and snippets context.
- [x] 4.4 Run build and targeted send verification after the simplification and AI request-generation changes.
