## 1. Graph Foundation

- [x] 1.1 Define Backend Knowledge Graph node, edge, evidence, confidence, and unresolved-link types in `src/types/`.
- [x] 1.2 Add graph builder utilities for creating typed nodes, typed edges, and endpoint-centric projections.
- [x] 1.3 Add shared source-location metadata support for parser and resolver output.
- [x] 1.4 Add fixtures representing endpoint-schema-controller-service-model backend structures.

## 2. Controller Resolution

- [x] 2.1 Extend endpoint parsing to preserve final route handler expressions separately from middleware.
- [x] 2.2 Resolve controller object method handlers such as `lahanController.createLahan`.
- [x] 2.3 Resolve imported controller function handlers such as `createLahan`.
- [x] 2.4 Represent unresolved inline or dynamic handlers with evidence and source location.
- [x] 2.5 Add tests for middleware/controller separation.

## 3. Service Flow Tracing

- [x] 3.1 Parse controller source modules and collect imported service symbols.
- [x] 3.2 Trace direct controller-to-service method calls.
- [x] 3.3 Trace service-to-service calls from service source modules.
- [x] 3.4 Preserve source-order call flow for resolved calls.
- [x] 3.5 Add tests for controller-service and nested service flow tracing.

## 4. Model and Entity Resolution

- [x] 4.1 Detect direct model calls such as `UserModel.create`, `Lahan.findOne`, and `Model.update`.
- [x] 4.2 Detect Prisma-style entity calls such as `prisma.user.create` and `prisma.lahan.findMany`.
- [x] 4.3 Classify model/entity access as read or write from method names.
- [x] 4.4 Detect basic entity relationships from supported model or ORM schema definitions.
- [x] 4.5 Add tests for model usage and entity relation extraction.

## 5. AI Context Builder

- [x] 5.1 Implement a builder that combines endpoints, schemas, controllers, services, models, middleware, auth signals, and evidence into a Backend Knowledge Graph.
- [x] 5.2 Implement endpoint-centric AI context projection from the graph.
- [x] 5.3 Mark missing controller, service, model, or relation links as unresolved without failing context generation.
- [x] 5.4 Include auth requirement inference from known auth middleware names and middleware metadata.
- [x] 5.5 Ensure AI context generation does not require network access or AI provider credentials.

## 6. CLI and Rendering

- [x] 6.1 Add an explicit CLI surface for AI context output, such as `sonic-point context` or `sonic-point scan --context`.
- [x] 6.2 Add JSON output for endpoint AI contexts and graph-level nodes/edges.
- [x] 6.3 Keep existing `scan` and `scan --schema` output backward compatible.
- [x] 6.4 Add a readable summary renderer for debugging resolved architecture flow.

## 7. Verification

- [x] 7.1 Add unit tests for graph node and edge creation.
- [x] 7.2 Add resolver tests for controller, service, model, middleware, and auth inference.
- [x] 7.3 Add integration test for `POST /api/lahan -> createLahanSchema -> lahanController.createLahan -> lahanService.create -> LahanModel`.
- [x] 7.4 Add regression test confirming partial graph output when one layer cannot be resolved.
- [x] 7.5 Run TypeScript build and relevant test suite.
