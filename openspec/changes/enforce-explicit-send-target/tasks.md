## 1. CLI Contract

- [x] 1.1 Update `send` command argument parsing to require a positional endpoint target whenever `--method` is provided.
- [x] 1.2 Add fast-fail validation and user-facing error output for missing endpoint target and method/path combinations that do not exist in the scan results.

## 2. Runner Selection

- [x] 2.1 Refactor `send --method` endpoint selection from method-wide filtering to single-endpoint lookup by method + path.
- [x] 2.2 Preserve `send --all` behavior as the only batch execution path and ensure default `send` behavior remains unchanged unless `--method` is used.

## 3. Verification

- [x] 3.1 Add test coverage for successful single-endpoint execution via `send --method <METHOD> <ENDPOINT>`.
- [x] 3.2 Add test coverage for missing endpoint target and unknown endpoint target errors.
- [x] 3.3 Run build and targeted CLI verification for the updated `send --method` contract.
