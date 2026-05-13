## Context

Current backend graph generation can identify schemas from validation middleware, but its execution-path resolution is inconsistent. The main failure mode is not schema detection; it is the jump from route handler to controller, from controller to service, and from service to model/entity. In practice, that means the graph often reports unresolved layers even when the code structure is conventional and statically analyzable.

This change focuses on the resolution layer only. It does not introduce AI calling, runtime code execution, or database access. The goal is to make the graph trustworthy enough that later AI features can reason about architecture instead of only request metadata.

## Goals / Non-Goals

**Goals:**
- Resolve controller handlers more accurately from route declarations and import/export patterns.
- Trace service calls from resolved controller modules, not from the route file alone.
- Detect model/entity usage from common service-layer database access patterns.
- Preserve partial graph output and unresolved markers when only part of the chain is discoverable.
- Attach evidence and confidence to inferred relationships.

**Non-Goals:**
- Do not call an LLM or depend on any external AI service.
- Do not execute application code at runtime.
- Do not attempt perfect coverage of every JavaScript or TypeScript pattern.
- Do not redesign the CLI surface beyond what is needed to expose the improved graph.

## Decisions

### Use staged resolution with explicit file context

The resolver should keep track of which file each step came from. Route parsing yields the handler reference, route resolution yields the controller source module, controller analysis yields service calls, and service analysis yields model/entity accesses.

Rationale: the current failure mode comes from using the wrong scope for later resolution. Keeping file context explicit prevents service tracing from accidentally querying the route file when the controller file is the real source of truth.

Alternative considered: continue with one global symbol lookup. Rejected because it hides scope boundaries and makes false negatives more likely in layered code.

### Normalize symbol matching before fallback heuristics

Resolution should prefer explicit module exports, object methods, and named imports before falling back to naming heuristics.

Rationale: exact matching is more reliable than heuristic matching, but exact matching alone is too narrow for common backend patterns. A staged approach gives us precision first and coverage second.

Alternative considered: only use string equality on `controller`, `service`, and `model` labels. Rejected because many codebases export functions under aliases or namespace objects.

### Keep graph results partial

The graph should keep resolved layers even when later layers fail. Unresolved controller, service, or model links should remain visible and be counted explicitly.

Rationale: a partially resolved graph is still useful for AI reasoning and debugging. Dropping the whole endpoint because one layer is missing would discard valid architectural evidence.

Alternative considered: fail the endpoint if any layer is unresolved. Rejected because it is too brittle and would reduce utility in real projects.

### Add evidence and confidence to inferred links

Every inferred link should carry source location, reason, and confidence.

Rationale: controller and service resolution will always include some heuristic behavior. Evidence lets users inspect why a link exists and lets downstream AI reason about uncertainty.

Alternative considered: only store the final label. Rejected because it makes the graph look more certain than it is.

### Keep model/entity detection heuristic but structured

Model/entity resolution should support common ORM and model-call patterns first, including direct model calls and Prisma-style access.

Rationale: model usage is often inferred from conventions rather than direct imports alone. A structured heuristic layer is appropriate here, but it should remain conservative and explicit about uncertainty.

Alternative considered: attempt deep schema inference from the whole codebase. Rejected for scope and complexity.

## Risks / Trade-offs

- **Heuristic false positives** -> Prefer explicit import/export links first and assign lower confidence to fallback matches.
- **Heuristic false negatives** -> Preserve unresolved markers so gaps stay visible instead of silently disappearing.
- **More AST analysis cost** -> Cache per-file analysis and avoid repeated parsing where possible.
- **Varied backend styles** -> Start with common Express/controller/service/ORM patterns and expand incrementally.
- **Evidence payload growth** -> Keep evidence concise and only include source snippets or references when needed.

## Migration Plan

1. Extend source analysis so route, controller, service, and model resolution can carry file context forward.
2. Update backend graph construction to use staged resolution and emit partial results.
3. Add confidence/evidence metadata without changing existing endpoint and schema scan behavior.
4. Add tests for direct controller methods, imported controller functions, nested service calls, and model/entity patterns.
5. Verify scan output still works when one or more layers cannot be resolved.

## Open Questions

- Which model patterns should be first-class in the first pass beyond Prisma and direct model calls?
- Should confidence be exposed only in JSON, or also summarized in the human-readable graph output?
- Should unresolved reasons be standardized across all graph layers, or kept lightweight per resolver?
