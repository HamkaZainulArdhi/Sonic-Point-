## ADDED Requirements

### Requirement: CLI SHALL own provider credentials
The system SHALL treat AI-provider and cloud-provider credentials as Sonic Point CLI configuration, not as downstream project configuration.

#### Scenario: Downstream project has no provider env
- **WHEN** the user runs a Sonic Point command against a project that does not define Gemini or Supabase env vars
- **THEN** the CLI still resolves provider credentials from its own CLI-owned provider configuration

#### Scenario: Project config remains backend-specific
- **WHEN** the user configures backend target settings such as base URL, login endpoint, or application credentials
- **THEN** those settings remain separate from AI and Supabase provider credentials

### Requirement: Provider access SHALL go through a CLI gateway
The system SHALL access Gemini, Supabase, and future external providers only through a centralized CLI provider gateway.

#### Scenario: Gemini client initialization
- **WHEN** the CLI initializes an AI client for payload generation or reasoning
- **THEN** it loads provider credentials through the CLI gateway instead of reading project-local provider env directly

#### Scenario: Supabase sync initialization
- **WHEN** the CLI initializes a sync provider for endpoint result persistence
- **THEN** it loads provider credentials through the same CLI gateway instead of reading project-local provider env directly

### Requirement: Downstream projects SHALL not be required to store provider secrets
The system SHALL not require downstream projects to define Supabase or AI provider secrets in order to use Sonic Point provider-backed features.

#### Scenario: Report command on clean project env
- **WHEN** the user runs a provider-backed command such as `report` from a project without provider secret env vars
- **THEN** the CLI can still execute provider-backed behavior as long as the CLI-owned provider configuration is present

#### Scenario: Project secret setup is omitted
- **WHEN** Sonic Point documentation instructs users how to enable AI or sync features
- **THEN** it does not require them to add provider secrets to the downstream project's `.env`

### Requirement: Legacy project provider env SHALL be treated as migration-only
The system SHALL treat provider env vars found in the downstream project as a legacy compatibility path rather than the primary contract.

#### Scenario: Legacy env detected
- **WHEN** the CLI detects provider env vars in a downstream project during the migration window
- **THEN** it warns that provider credentials should be moved to Sonic Point CLI configuration

#### Scenario: CLI provider config also exists
- **WHEN** both CLI-owned provider config and legacy downstream project env are present
- **THEN** the CLI prefers the CLI-owned provider config

### Requirement: CLI SHALL provide explicit provider setup UX
The system SHALL expose a dedicated CLI workflow for configuring provider credentials outside project scope.

#### Scenario: User initializes provider config
- **WHEN** the user wants to enable Gemini or Supabase-backed features
- **THEN** the CLI offers a dedicated provider setup command that stores the credentials in CLI-owned configuration instead of the downstream project
