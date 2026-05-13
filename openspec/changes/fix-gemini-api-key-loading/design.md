# Design: Fix GEMINI_API_KEY Loading in Sonic Point CLI

## Overview

This design describes how to refactor the Sonic Point CLI to load the GEMINI_API_KEY from an internal environment configuration, enabling AI-powered features without requiring users to create a .env file in their backend project.

## Approach

- Update the CLI initialization logic to first check for GEMINI_API_KEY in the CLI's own environment (e.g., process.env or a dedicated config file).
- Fallback to the user's backend project .env only if the key is not found in the CLI environment.
- Provide clear messaging to users if the key is missing, indicating where to set it for the CLI.
- Ensure backward compatibility: if users already have a .env in their backend project, it should still work.

## Implementation Steps

1. Refactor the CLI entry point to prioritize loading GEMINI_API_KEY from the CLI environment.
2. Update documentation and help output to instruct users to set GEMINI_API_KEY for the CLI, not just in their backend project.
3. Add tests to verify the CLI loads the key correctly from both locations.
4. Ensure error messages are clear and actionable.

## Risks & Mitigations

- **Risk:** Users may have conflicting GEMINI_API_KEY values in different locations.
  - **Mitigation:** Document the precedence order and provide warnings if multiple sources are detected.
- **Risk:** Breaking existing workflows.
  - **Mitigation:** Maintain fallback to backend .env for backward compatibility.

## Dependencies

- proposal.md (for context and requirements)

## Out of Scope

- Changes to backend project environment loading logic (only CLI behavior is affected).
