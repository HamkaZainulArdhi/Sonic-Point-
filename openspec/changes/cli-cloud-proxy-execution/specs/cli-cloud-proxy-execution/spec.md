## ADDED Requirements

### Requirement: Customer CLI SHALL use Sonic Point API as the cloud proxy
The system SHALL route customer-facing provider-backed workflows through Sonic Point API instead of requiring the CLI on the customer machine to talk directly to Supabase or AI providers.

#### Scenario: Report publishes through managed API
- **WHEN** a customer runs a provider-backed command such as `report`
- **THEN** the CLI sends the resulting runtime session to Sonic Point API rather than requiring direct Supabase credentials on the customer machine

#### Scenario: Provider secrets remain server-side
- **WHEN** Sonic Point API processes a customer report or AI-backed request
- **THEN** Supabase and AI provider credentials are used only on the Sonic Point server side

### Requirement: Customer machines SHALL not require provider setup
The system SHALL not require customer machines to run `provider init` or configure Supabase/Gemini secrets for normal managed usage.

#### Scenario: Customer onboarding for managed usage
- **WHEN** a customer installs Sonic Point for normal managed operation
- **THEN** the setup flow does not require provider secret input such as Supabase keys or Gemini API keys

#### Scenario: Report without provider init
- **WHEN** a customer runs `report` in managed mode without any local provider config
- **THEN** the CLI can still publish through Sonic Point API as long as the customer is authorized to use the managed service

### Requirement: Managed mode SHALL preserve local execution
The system SHALL preserve local endpoint execution while moving persistence and provider-backed cloud processing to Sonic Point API.

#### Scenario: Local backend execution with managed publish
- **WHEN** the customer runs `report`
- **THEN** the CLI still executes the endpoint tests locally against the target backend and publishes only the resulting session data to Sonic Point API

#### Scenario: Managed API unavailable
- **WHEN** local execution succeeds but Sonic Point API cannot be reached
- **THEN** the CLI reports the managed publish failure clearly without pretending that provider-backed persistence succeeded

### Requirement: Managed usage SHALL authenticate to Sonic Point service, not to downstream providers
The system SHALL authenticate customer access against Sonic Point service boundaries rather than exposing Supabase or AI-provider authentication on the customer machine.

#### Scenario: Customer authorized for managed service
- **WHEN** a customer has valid Sonic Point service authentication
- **THEN** the CLI is allowed to publish report data through Sonic Point API without needing Supabase or Gemini credentials locally

#### Scenario: Customer not authenticated
- **WHEN** a customer attempts a managed provider-backed flow without Sonic Point service authorization
- **THEN** the CLI reports that Sonic Point service authentication is required

### Requirement: Direct provider mode SHALL become explicit override only
The system SHALL treat direct local provider configuration as an explicit internal/dev override rather than the default customer contract.

#### Scenario: Internal development override
- **WHEN** an internal or self-hosted user explicitly chooses direct provider mode
- **THEN** the CLI may still use local provider configuration through an explicit override path

#### Scenario: Customer documentation
- **WHEN** documentation explains how customers enable managed cloud features
- **THEN** it does not present `provider init` as the standard customer setup path
