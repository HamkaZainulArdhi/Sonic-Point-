## Why

Sonic Point already links endpoints to schemas, but controller, service, and model resolution is still too shallow to explain how backend code actually executes. That leaves the AI graph useful for request-shape lookup, but weak for reasoning about business flow, entity usage, and architecture.

## What Changes

- Strengthen backend graph resolution so endpoint context can reliably connect route handlers to controllers, controllers to services, and services to models/entities.
- Preserve partial results when a layer cannot be resolved instead of collapsing the entire endpoint into unresolved state.
- Add evidence and confidence metadata to resolved and inferred relationships so the graph can distinguish explicit links from heuristic ones.
- Improve source analysis to understand common route, controller, service, export, and ORM/model patterns more accurately.
- Keep existing endpoint and schema scanning behavior backward compatible.

## Capabilities

### New Capabilities
- `backend-graph-resolution`: Resolve backend execution paths from route handlers through controller, service, and model/entity layers with evidence, confidence, and unresolved markers.

### Modified Capabilities

None.

## Impact

- `src/backendGraph.ts` needs richer resolution flow and evidence handling.
- `src/analysis/sourceAnalyzer.ts` needs broader symbol and call extraction.
- `src/parser/endpointParser.ts` and `src/parser/routeChainParser.ts` need stronger handler capture for route declarations.
- `src/resolver/` may need helper logic for module, export, and symbol resolution.
- `src/renderer/` should keep the current summary readable while showing partial graph results more clearly.
- Tests need coverage for controller resolution, service tracing, model/entity detection, and unresolved fallback behavior.
