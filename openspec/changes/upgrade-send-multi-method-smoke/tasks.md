## 1. Request Planning

- [x] 1.1 Refactor the GET-only send runner into a method-aware request planner for `GET`, `POST`, `PUT`, and `DELETE`.
- [x] 1.2 Add `sonic-point init` to persist reusable auth configuration and let `send` reuse saved token/base URL/login settings across sessions.
- [x] 1.3 Make `send --method <METHOD>` and `send --all` drive the actual executed request methods without re-filtering everything back to GET.

## 2. Payload Generation

- [x] 2.1 Build a payload-structure extractor from the existing endpoint-to-schema bridge.
- [x] 2.2 Generate deterministic sample payloads for simple required fields such as string, number, boolean, enum, email, and min-length password.
- [x] 2.3 Add optional Gemini-assisted sample value filling that only runs after payload structure is derived from schema.
- [x] 2.4 Add fallback manual input or skip behavior when a write endpoint has no linked schema or an unresolved required field.

## 3. Path Resolution and Safety

- [x] 3.1 Reuse dynamic path resolution for `PUT` and `DELETE`, not only GET.
- [x] 3.2 Add explicit handling when path parameters cannot be resolved automatically.
- [x] 3.3 Add a safety gate for destructive requests, especially `DELETE` during `send --all`.

## 4. Verification

- [x] 4.1 Add coverage for `send --method POST` executing POST requests with schema-derived payloads.
- [x] 4.2 Add coverage for `send --all` executing mixed methods through the method-specific planner.
- [x] 4.3 Add coverage for login config reuse, missing schema fallback, and unresolved path-parameter fallback.
- [x] 4.4 Run build and targeted send verification against a fixture or sample backend.
