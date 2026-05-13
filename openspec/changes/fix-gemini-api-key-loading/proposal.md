# Proposal: Fix GEMINI_API_KEY Loading in Sonic Point CLI

## Why

Currently, users must manually create a `.env` file in their backend project to enable AI-powered features in the Sonic Point CLI. This extra step causes confusion and friction, especially for new users, and results in AI features being disabled by default. The CLI should provide a seamless experience by loading the GEMINI_API_KEY from its own configuration, independent of the user's backend project structure.

## What Changes

- Refactor the CLI to load the GEMINI_API_KEY from an internal Sonic Point environment configuration.
- Remove the requirement for users to manually create a `.env` file in their backend project for AI features.
- Ensure the CLI can access the GEMINI_API_KEY regardless of the current working directory or project structure.

## Capabilities

- AI-powered payload generation is enabled by default if GEMINI_API_KEY is set in the Sonic Point CLI environment.
- Users do not need to perform extra setup steps for AI features.
- Improved onboarding and usability for new and existing users.

## Impact

- Backward compatible: Existing users with a `.env` file in their backend project will continue to work.
- New users will have AI features enabled automatically if the key is set in the CLI environment.
- Reduces support requests and confusion related to AI feature setup.
