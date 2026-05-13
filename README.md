# ⚡ Sonic Point

> AI-powered CLI tool for scanning, testing, and documenting API endpoints automatically.

[![npm version](https://img.shields.io/npm/v/sonic-point.svg)]

## What is Sonic Point?

Sonic Point scans your backend codebase, discovers all API endpoints, generates realistic test payloads using AI, fires off the requests, and publishes a shareable report — all from the terminal.

No manual Postman collections. No hand-written test scripts. Just point it at your backend and go.

---

## Features

- **Endpoint Discovery** — Scans Express, FastAPI, Django, and more. Parses dynamic routes and extracts HTTP method, path, and parameters automatically.
- **Schema Extraction** — Detects Zod, Joi, and Yup validation schemas and links them to their endpoints.
- **Backend Knowledge Graph** — Maps controllers, services, and middleware relationships for richer AI context.
- **AI Payload Generation** — Uses Gemini AI to generate realistic, schema-aware request bodies — not random dummy data.
- **Automated Testing** — Sends authenticated HTTP requests, resolves dynamic parameters, and summarizes results in a clean table.
- **Shareable Reports** — Publishes results to a hosted dashboard and gives you a shareable URL.

---

## Installation

```bash
npm install -g sonic-point
```

Requires **Node.js 18+**.

---

## Quick Start

```bash
# 1. Point it at your backend
sonic-point init

# 2. Discover all endpoints
sonic-point scan

# 3. Run the tests
sonic-point send --all

# 4. Publish a report
sonic-point report
```

---

## Commands

### `sonic-point init`

Interactive setup. Configures your base URL, login endpoint, credentials, and token field. Saves everything to `.sonicpoint.json`.

```bash
sonic-point init
```

---

### `sonic-point scan`

Scans your codebase and lists all discovered endpoints.

```bash
sonic-point scan              # Basic endpoint discovery
sonic-point scan --schema     # Also extract and link validation schemas
sonic-point scan --context    # Build full backend knowledge graph
sonic-point scan --snippets   # Output source code snippets as JSON
```

---

### `sonic-point schema`

Extracts and displays all validation schemas found in your codebase, rendered in a readable table.

```bash
sonic-point schema
```

---

### `sonic-point send`

Sends HTTP requests to your endpoints. Automatically handles auth tokens, resolves dynamic path parameters (`:id`, `:userId`, etc.), and uses Gemini AI to generate POST/PUT/PATCH payloads.

```bash
sonic-point send --all                    # Test all endpoints
sonic-point send /api/users               # Test a specific endpoint
sonic-point send /api/users --method GET  # Filter by HTTP method
```

---

### `sonic-point report`

Publishes your cached test results to a hosted dashboard and returns a shareable URL.

```bash
sonic-point report              # Publish all results
sonic-point report GET          # Publish only GET results
sonic-point report GET /api/users
```

**Example output:**
```
✔ Report published successfully!
Session ID: abc-123-xyz
Report URL: https://sider.hackathon.sev-2.com/report/session/abc-123-xyz
```

---

## Configuration

**`.sonicpoint.json`** — created by `sonic-point init`:

```json
{
  "baseUrl": "http://localhost:3000",
  "loginEndpoint": "/api/auth/login",
  "email": "test@example.com",
  "password": "password123",
  "tokenField": "data.token"
}
```

**`.env`** — optional, for AI payload generation:

```env
GEMINI_API_KEY=your-api-key-here
```

---

## How It Works

```
sonic-point init
    └── saves .sonicpoint.json

sonic-point scan
    └── parses your codebase (AST traversal)
    └── discovers endpoints, schemas, relationships

sonic-point send --all
    └── authenticates using your credentials
    └── generates payloads with Gemini AI
    └── fires HTTP requests
    └── caches results locally

sonic-point report
    └── publishes results to Supabase
    └── returns shareable report URL
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript |
| CLI | Commander.js |
| Code Analysis | Babel Parser/Traverse |
| AI | Google Gemini API |
| HTTP | Fetch API |
| Terminal UI | ora, chalk, boxen, cli-table3 |
| Storage | Supabase PostgreSQL |

---

## Documentation

- [Session Report Contract](docs/session-report.md)
- [Supabase Schema](docs/supabase-publish.md)
- [Provider Setup](docs/provider-setup.md)
- [CLI Output Details](FEATURES-SUMMARY.md)

