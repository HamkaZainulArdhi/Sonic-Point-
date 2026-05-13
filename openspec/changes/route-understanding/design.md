## Context

Sonic Point currently scans Express.js projects and detects route definitions. However, because Express.js allows modular routing where routes are defined across many files and mounted hierarchically, the current scanner often produces incomplete endpoint paths. For example:

**Current behavior:**
- `routes/users.ts` defines `router.get('/:id', handler)`
- `app.ts` mounts it with `app.use('/api/users', userRoutes)`
- Scanner returns: `/:id` (incomplete)

**Desired behavior:**
- Scanner should return: `/api/users/:id` (complete path reflecting actual API)

This requires building a complete routing graph by following import chains and mount relationships, then resolving paths through the hierarchy. The current `buildRouteTree()` partially does this but lacks explicit hierarchy tracking and full prefix composition.

## Goals / Non-Goals

**Goals:**
- Reconstruct complete endpoint paths by resolving all prefix chains from entry files
- Track mount relationships and parent-child router connections
- Handle parametric routes at multiple levels (e.g., `/api/:version/users/:userId/posts/:postId`)
- Detect and safely handle circular mount patterns
- Support both `app.use(prefix, router)` and `router.use(prefix, nestedRouter)` patterns
- Provide structure information for hierarchy visualization
- Maintain backward compatibility with existing endpoint format

**Non-Goals:**
- Runtime route execution or validation
- Middleware evaluation or execution order analysis
- Dynamic route generation (routes created at runtime)
- Multi-framework support in this change
- Route parameter type inference
- Route documentation generation (handled separately)

## Decisions

### 1. Build Complete Routing Graph as Intermediate Data Structure
**Decision**: Create explicit graph representation (Mount nodes, Route nodes, edges) before generating final endpoints.

**Rationale**: Enables proper hierarchy tracking, cycle detection, and potential reuse for visualization/analysis. Makes path resolution logic clearer and testable.

**Alternatives considered**:
- Direct path calculation during AST traversal: Simpler but loses hierarchy info; harder to debug
- Post-process collected routes: Less efficient, requires re-analyzing relationships

### 2. Resolve Paths During Tree Building, Not During Output
**Decision**: During `buildRouteTree()`, traverse the mount graph and produce endpoints with fully resolved paths immediately.

**Rationale**: Keeps scanner output clean and consistent; consumers get correct paths without post-processing. Easier to test and reason about.

**Alternatives considered**:
- Lazy path resolution in output renderers: Couples rendering logic to path resolution
- Store path segments and compose on demand: Adds complexity for marginal benefit

### 3. Handle Circular Mounts with Visited Set
**Decision**: Track visited files during graph traversal; if a file is already being processed, stop recursion.

**Rationale**: Prevents infinite loops and handles realistic edge cases. Simple to implement and reason about.

**Alternatives considered**:
- Throw error on circular mounts: Too strict; real projects may have cycles
- Depth limit: Fragile; arbitrary depth limits are error-prone

### 4. Store Mount Metadata for Hierarchy Reconstruction
**Decision**: Add optional metadata to endpoints tracking: mount parent file, mount path segment, depth in hierarchy.

**Rationale**: Enables future features (hierarchy visualization, debugging routing issues). Useful for developers understanding complex routing.

**Alternatives considered**:
- Only store final path: Information loss; harder to debug routing issues
- Store full mount chain: Could add size; metadata structure is sufficient

### 5. Path Parameters Merge Into Resolved Path
**Decision**: Merge path parameters from all levels into the final path string (e.g., `/api/:version/users/:id`).

**Rationale**: Produces the actual URL pattern developers need; easy to understand and work with.

**Alternatives considered**:
- Store parameters in separate array: Requires consumers to reconstruct path
- Use templating syntax: Adds complexity without benefit

## Risks / Trade-offs

| Risk | Mitigation |
|------|-----------|
| Circular mount handling could mask actual configuration errors | Include validation warnings for circular patterns; document behavior |
| Import resolution may fail for dynamic paths or aliased imports | Document scope; add detailed error messages for unresolved imports |
| Deeply nested hierarchies could produce long paths (UX issue) | Store hierarchy metadata separately; display compactly in UI |
| Graph construction adds complexity to scanner | Write comprehensive tests; keep graph building logic isolated and documented |
| Breaking changes if old code relies on incomplete paths | Verify output is actually improvement via integration tests; paths should be more complete |

## Migration Plan

1. **Phase 1**: Add Mount and hierarchy types to type system
2. **Phase 2**: Implement graph building logic separate from existing path resolution
3. **Phase 3**: Integrate graph building into buildRouteTree
4. **Phase 4**: Update path resolution to use complete graph
5. **Phase 5**: Add hierarchy metadata to endpoints
6. **Phase 6**: Testing, documentation, validation

No breaking API changes; output is backward compatible (paths are just more complete).

## Open Questions

- Should we expose the mount graph structure to consumers? (Defer: could be useful for visualization, decide based on feedback)
- Should we optimize for very large projects with 1000+ routes? (Defer: measure performance first before optimizing)
- How to handle routes defined on `app` vs. `router` objects uniformly? (Determine during implementation)
