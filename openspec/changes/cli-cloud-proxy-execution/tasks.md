## 1. Cloud Proxy Contract

- [x] 1.1 Define the CLI-to-Sonic Point API request/response contract for report/session ingestion.
- [x] 1.2 Add a Sonic Point cloud client module in the CLI for sending provider-backed payloads to the managed API.
- [x] 1.3 Separate managed customer mode from explicit direct-provider dev/internal mode.

## 2. Report Proxy Integration

- [x] 2.1 Refactor `report` so customer-facing sync publishes runtime results to Sonic Point API instead of requiring local Supabase credentials.
- [x] 2.2 Return managed ingestion metadata such as dashboard/project/report references from the Sonic Point API response.
- [x] 2.3 Preserve local endpoint execution while moving persistence responsibility to the cloud proxy.

## 3. Customer Authentication UX

- [x] 3.1 Add or define a Sonic Point authentication/setup flow for customer access to the managed cloud proxy.
- [x] 3.2 Remove `provider init` from normal customer onboarding and reposition it as internal/dev override only.
- [x] 3.3 Update runtime messaging so customer flows reference Sonic Point account/service auth rather than Supabase or Gemini provider setup.

## 4. Verification And Docs

- [x] 4.1 Add tests covering report ingestion through a mocked Sonic Point API client without local provider credentials.
- [x] 4.2 Add tests covering managed-mode error handling when the Sonic Point API is unavailable.
- [x] 4.3 Update documentation to describe the new managed proxy architecture and customer setup flow.
- [x] 4.4 Run build and targeted CLI verification for the new cloud-proxy report flow.
