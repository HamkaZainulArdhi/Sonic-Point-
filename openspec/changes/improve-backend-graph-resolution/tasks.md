## 1. Resolution Foundations

- [x] 1.1 Extend shared graph and source-analysis types to carry source location, evidence, confidence, and unresolved reasons for controller, service, and model links.
- [x] 1.2 Normalize endpoint handler capture so route declarations retain the final controller expression and preserve middleware separately.
- [x] 1.3 Add helpers for module, export, and symbol normalization that can be reused by controller and service resolvers.

## 2. Controller Resolution

- [x] 2.1 Resolve controller object methods from route handlers using the imported module context.
- [x] 2.2 Resolve imported controller functions and namespace-style controller references.
- [x] 2.3 Preserve unresolved controller handlers explicitly when the route target cannot be statically named.
- [x] 2.4 Add tests for route handler extraction and controller resolution edge cases.

## 3. Service Flow Tracing

- [x] 3.1 Trace service calls from the resolved controller source module instead of the route file.
- [x] 3.2 Detect nested service-to-service calls when the callee is statically identifiable.
- [x] 3.3 Preserve source-order service flow for each controller or service body.
- [x] 3.4 Add tests for controller-service and service-service call tracing.

## 4. Model and Entity Resolution

- [x] 4.1 Detect direct model calls and namespace-based model usage from service code.
- [x] 4.2 Detect Prisma-style entity access and classify read/write intent from method names.
- [x] 4.3 Record entity relationships when the codebase exposes enough model metadata to infer them.
- [x] 4.4 Add tests for model/entity resolution and heuristic confidence handling.

## 5. Graph Output and Verification

- [x] 5.1 Update backend graph rendering so partial resolution and unresolved layers remain visible.
- [x] 5.2 Ensure graph generation still preserves existing schema links and endpoint coverage.
- [x] 5.3 Add regression coverage for partial graph results when controller, service, or model resolution fails.
- [x] 5.4 Run TypeScript build and targeted CLI verification for `scan --context`.
