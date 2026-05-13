## 1. Provider Config Boundary

- [x] 1.1 Introduce a dedicated CLI-owned provider config store separate from project `.sonic-point.json`.
- [x] 1.2 Add provider config loading utilities that resolve Gemini and Supabase credentials from the CLI layer first.
- [x] 1.3 Add a migration path that warns when legacy provider env vars are still being sourced from a downstream project.

## 2. Provider Gateway Refactor

- [x] 2.1 Refactor Gemini client initialization to read only through a CLI provider gateway instead of project `.env`.
- [x] 2.2 Refactor Supabase sync provider initialization to read only through the same CLI provider gateway.
- [x] 2.3 Preserve project execution config for backend auth/base URL while preventing provider secret reads from the project target.

## 3. CLI Setup UX

- [x] 3.1 Add a dedicated CLI command or subcommand for configuring provider credentials outside project scope.
- [x] 3.2 Keep `sonic-point init` focused on backend target execution settings only.
- [x] 3.3 Update help text and runtime warnings so users understand provider secrets belong to Sonic Point, not their downstream project.

## 4. Verification And Docs

- [x] 4.1 Add tests proving AI and Supabase features can run even when the downstream project has no provider env vars.
- [x] 4.2 Add tests covering legacy env detection and warning behavior.
- [x] 4.3 Update documentation to remove project-level provider env setup instructions and replace them with CLI-level setup guidance.
- [x] 4.4 Run build and targeted CLI verification for provider-backed `send`/`report`/sync flows after the refactor.
