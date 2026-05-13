## Why

Sonic Point currently understands the shallow link between endpoints and validation schemas, but that is not enough for AI to reason about backend architecture. AI needs a structured backend knowledge graph that connects request shape, route handler, controller, service, model, middleware, entity relations, and business intent before any AI caller is useful.

## What Changes

- Add an AI Context Builder that produces a Backend Knowledge Graph from scanned backend source code.
- Extend endpoint understanding from `Endpoint <-> Schema` into `Endpoint <-> Schema <-> Controller <-> Service <-> Model`.
- Extract controller references from route handlers and resolve imported controller modules where possible.
- Trace controller calls into service layer functions and service calls into model/database access.
- Identify model/entity usage and basic relationships from ORM/model definitions and service-level data access patterns.
- Normalize middleware and auth information into endpoint context, including whether authentication appears required.
- Produce structured JSON context suitable for later AI reasoning, documentation, test generation, and architecture questions.
- Keep AI model calling out of scope for this change; this change prepares the context that an AI caller would consume later.

## Capabilities

### New Capabilities

- `backend-knowledge-graph`: Build a normalized graph connecting endpoints, schemas, controllers, services, models, middleware, and business-flow edges.
- `controller-resolution`: Resolve route handlers and controller method references from route declarations to source modules and exported functions.
- `service-flow-tracing`: Trace controller-to-service calls and service-to-service calls to represent application flow.
- `model-entity-resolution`: Detect model/entity usage from services and controllers, including common ORM/model access patterns.
- `ai-context-output`: Emit an AI-ready structured context object for each endpoint and for the overall backend graph.

### Modified Capabilities

None.

## Impact

- **Code modified**:
  - `src/apiGraph.ts` evolves from endpoint-schema graph building into backend knowledge graph assembly.
  - `src/types/` gains graph node and edge types for controllers, services, models, middleware, and AI context output.
  - `src/parser/` gains controller, service, model, import/export, and call-expression analyzers.
  - `src/resolver/` gains resolvers for route handlers, controller methods, service calls, model usage, and entity relationships.
  - `src/renderer/` may add JSON and human-readable graph renderers for AI context inspection.
  - `bin/index.ts` and `src/cli.ts` expose the context builder through CLI options.
- **API changes**: Adds a structured Backend Knowledge Graph output while keeping existing endpoint and schema scan behavior backward compatible.
- **Breaking**: None expected.
- **Dependencies**: No AI provider dependency is required for this change.
