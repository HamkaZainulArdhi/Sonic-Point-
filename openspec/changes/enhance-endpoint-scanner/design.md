
## Context

Sonic Point is a Node.js/TypeScript CLI tool that scans backend Express.js projects to discover API endpoints. The current scanner:
- Finds all code files and parses AST using Babel
- Detects route definitions (GET, POST, PUT, DELETE, PATCH, OPTIONS, HEAD)
- Resolves import/require statements and router mounts
- Builds a route tree and deduplicates endpoints

**Current gaps:**
- Limited metadata extraction (basic controller/middleware name only)
- Route resolution doesn't capture full middleware chain
- No detection of route parameters, auth guards, or validation schemas
- Entry file detection is basic (just looks for files with mounts)
- No indication of nested prefix hierarchy
- Cannot distinguish between active mounted routes and dead code

## Goals / Non-Goals

**Goals:**
- Extract complete middleware chain and guard detection for each endpoint
- Improve route parameter and path variable parsing
- Resolve and display full prefix hierarchy (e.g., `/api/v1/users/:id` from nested mounts)
- Detect unmounted/dead routes and flag them
- Enhance Endpoint type with optional metadata fields (auth, params, validators)
- Maintain backward compatibility with existing endpoint output format
- Keep scanner focused on Express.js (v4+)

**Non-Goals:**
- Support for GraphQL, gRPC, or other API styles
- Runtime execution or validation of endpoints
- Integration with API documentation standards (OpenAPI, AsyncAPI)
- Authentication/authorization testing
- Multi-framework support (Fastify, Hono, etc.) in this change

## Decisions

### 1. Extend Endpoint Type with Metadata Fields
**Decision**: Add optional fields to `Endpoint` type rather than creating a separate metadata structure.

**Rationale**: Keeps data model simple and allows gradual metadata extraction without refactoring output consumers. New fields are optional so existing code continues to work.

**Alternatives considered**:
- Create separate `EndpointMetadata` type: More modular but adds complexity for consumers
- Flatten metadata into string arrays: Less structured, harder to extend later

### 2. Parse Middleware Chain During Endpoint Detection
**Decision**: During AST traversal, capture all arguments to route methods (not just controller) and classify them as middleware vs. handler.

**Rationale**: Middleware order matters for auth/validation; capturing chain allows later analysis of guard sequences. Done at parse time rather than resolution time to avoid complexity.

**Alternatives considered**:
- Post-process resolved routes: Requires tracking original AST nodes, adds complexity
- Only capture middleware names: Loses information about inline middleware

### 3. Improve Entry File Detection
**Decision**: Mark a file as entry file if it contains mounts (app.use/router.use) pointing to OTHER files, not just self-referential definitions.

**Rationale**: Distinguishes between files that define the routing structure (entries) vs. files that define routes within a namespace (route files).

**Alternatives considered**:
- Heuristic: Scan for common entry names (app.js, server.ts, index.ts)—too fragile
- Mark all files with mounts as entries—conflates concerns

### 4. Flag Dead Routes During Deduplication
**Decision**: During endpoint uniqueness check, also track which routes are never mounted. Store unmounted routes separately in scanner output.

**Rationale**: Helps developers find accidentally defined but not connected routes. Useful for cleanup and debugging.

**Alternatives considered**:
- Warn during scan but don't include in output—information loss
- Create separate validation pass—adds complexity to scanning

### 5. Keep Hierarchy Information in Path String
**Decision**: Store full resolved path in endpoint.path (e.g., `/api/v1/users/:id`), and optionally add path metadata (prefix chain) as new field.

**Rationale**: Maintains backward compatibility while allowing consumers to access hierarchy if needed. Resolved path is the most useful representation.

**Alternatives considered**:
- Store prefix chain as separate array—requires consumers to re-join
- Only store relative path and require consumers to resolve—regression in UX

## Risks / Trade-offs

| Risk | Mitigation |
|------|-----------|
| Middleware chain parsing may miss inline arrow functions | Document known limitations; add comprehensive tests; warn if middleware not named |
| Adding optional fields to Endpoint could create confusion about what's always present | Document field availability; use strict typing with optional properties |
| Dead route detection increases output verbosity | Optional flag to suppress in output; group dead routes separately |
| AST parsing complexity grows; may introduce false positives | Keep logic focused; add integration tests with real Express projects |
| Circular mount imports could cause infinite resolution | Maintain visited set during tree building (already done) |

## Migration Plan

1. **Phase 1**: Extend Endpoint type and update type definitions
2. **Phase 2**: Enhance parser to capture middleware chains
3. **Phase 3**: Improve route tree resolution to capture full prefix hierarchy
4. **Phase 4**: Add dead route detection and reporting
5. **Phase 5**: Update CLI output format to display new metadata (if helpful)
6. **Phase 6**: Add tests and documentation

Current API remains stable; new fields are optional. No breaking changes to public API.

## Open Questions

- Should we parse TypeScript interfaces to infer parameter types and response types? (deferred to future phase)
- How to handle async middleware vs. sync middleware distinction? (defer; current chain capture is sufficient)
- Should we attempt to parse validation schemas (e.g., Joi, Zod, Yup)? (defer to future; current reference capture is sufficient)
