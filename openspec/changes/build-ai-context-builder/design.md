## Context

Sonic Point already scans Express endpoints and can connect endpoints to validation schemas through explicit validation middleware. That gives useful request-shape context, but it does not explain what code executes after the route, which service owns the business logic, which model/entity is touched, or how the data flows through the backend.

The next step is an AI Context Builder that turns scanner output into a Backend Knowledge Graph. The graph is the AI-facing artifact. AI calling, prompt orchestration, and provider integration remain separate future work.

Current relevant pieces:
- `scanEndpoints()` discovers method, path, middleware, controller, source file, and validation schema references.
- `scanSchemas()` extracts Joi, Zod, and Yup schema definitions.
- `buildApiGraph()` currently joins endpoints to schemas.
- `renderApiGraph()` prints body endpoints and required fields.

## Goals / Non-Goals

**Goals:**
- Build a normalized graph from endpoint to schema, controller, service, model/entity, middleware, auth signal, and business-flow edges.
- Resolve common Express architecture patterns without requiring project-specific configuration first.
- Preserve confidence and evidence for every inferred link so AI can distinguish known facts from guesses.
- Produce JSON output that is stable enough for later AI prompts, documentation, and test generation.
- Keep existing scan behavior backward compatible.

**Non-Goals:**
- Do not call an AI model in this change.
- Do not execute application code or load backend modules at runtime.
- Do not require database connections.
- Do not attempt perfect static analysis for every JavaScript/TypeScript pattern.
- Do not replace existing endpoint/schema scanning commands.

## Decisions

### Use a typed Backend Knowledge Graph

Represent backend understanding as nodes and edges rather than one large endpoint object only.

Core node types:
- `endpoint`
- `schema`
- `controller`
- `service`
- `model`
- `middleware`
- `entity`

Core edge types:
- `validates_with`
- `handled_by`
- `calls`
- `uses_model`
- `requires_auth`
- `reads_entity`
- `writes_entity`

Rationale: a graph naturally supports "what is connected to this endpoint?" and later supports multiple controllers, services, models, and relations without reshaping the output.

Alternative considered: attach all fields directly to each endpoint. That is simpler for one endpoint but becomes brittle when services/models are shared across many endpoints.

### Build endpoint-centric AI context from graph projection

The internal model is a graph, but the AI-facing output includes endpoint-centric projections:

```json
{
  "endpoint": "/api/register",
  "method": "POST",
  "schema": {
    "required": ["nama", "email", "password"],
    "types": {
      "nama": "string",
      "email": "email",
      "password": "min:6"
    }
  },
  "controller": "authController.register",
  "service": "authService.register",
  "model": ["User"],
  "middlewares": ["validateRegister"],
  "authRequired": false
}
```

Rationale: graph storage is flexible, endpoint projection is easy for AI prompts and CLI users.

### Resolve links in layered passes

Use staged resolvers:
1. Endpoint and route handler resolver
2. Schema linker
3. Controller resolver
4. Service call tracer
5. Model/entity resolver
6. Auth and middleware classifier
7. AI context projector

Rationale: each layer can be tested independently and can emit partial graph context even when later layers fail.

### Preserve evidence and confidence

Each inferred edge SHALL include:
- source location when available
- reason, such as `explicit-validation-middleware`, `route-handler-reference`, `controller-service-call`, or `model-method-call`
- confidence score

Rationale: static analysis will sometimes infer relationships from naming conventions. AI context must expose uncertainty instead of presenting weak guesses as facts.

### Support common conventions first

Initial detection focuses on common backend structures:
- Express route declarations
- controller object method references, such as `lahanController.createLahan`
- imported controller functions, such as `createLahan`
- service calls inside controller bodies, such as `lahanService.create(...)`
- ORM/model calls inside services, such as `Lahan.create(...)`, `prisma.lahan.create(...)`, or `UserModel.findOne(...)`

Rationale: this covers the architecture style described in the target use case while keeping implementation feasible.

### Keep AI provider integration separate

The output of this change is deterministic context. AI calling can be added later as a separate change that consumes this graph.

Rationale: mixing graph extraction and AI prompting would make failures harder to debug and would require provider dependencies too early.

## Risks / Trade-offs

- **Static analysis misses dynamic patterns** -> Emit partial graph context with `unknown` links and evidence, rather than failing the whole endpoint.
- **Naming convention inference can be wrong** -> Use confidence scoring and prefer explicit imports/calls over name matching.
- **Large repositories may be slow** -> Cache parsed ASTs per file and avoid repeated filesystem traversal across resolver passes.
- **Multiple active OpenSpec changes touch scanning** -> Keep this change focused on graph/context builder contracts and integrate with existing scanner APIs conservatively.
- **Different ORMs expose different model patterns** -> Start with generic model call patterns and add ORM-specific adapters incrementally.

## Migration Plan

1. Add new graph types and resolvers without changing existing `scan` output.
2. Extend `buildApiGraph()` or add a new builder that can produce Backend Knowledge Graph data.
3. Add CLI output for AI context behind an explicit option or command.
4. Keep `scan` and `scan --schema` compatible while adding richer context output.
5. If graph generation fails for a project, fall back to endpoint/schema context with warnings.

## Open Questions

- Should the CLI expose this as `sonic-point context`, `sonic-point scan --context`, or upgrade `scan --schema` into richer graph output?
- Which ORM patterns should be first-class in v1: Mongoose, Prisma, Sequelize, TypeORM, or generic model calls?
- Should business intent be inferred only from names and call flow, or also from comments and surrounding code?
