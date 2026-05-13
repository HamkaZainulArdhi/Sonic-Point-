## Why

Modern backend projects use deeply nested, modular route structures spread across multiple files. Developers face confusion: "Is this endpoint `/users/:id` or `/api/v1/users/:id`?" Without proper route understanding, the scanner produces incomplete endpoint paths that don't reflect actual API surface. This enhancement ensures Sonic Point reconstructs the complete endpoint paths by following the full router hierarchy and mount prefix chain.

## What Changes

- **Hierarchical path reconstruction**: Build and traverse complete router mount chains to produce full endpoint paths
- **Prefix composition**: Resolve all prefixes from nested `app.use()` and `router.use()` mounts in correct order
- **Mount relationship tracking**: Record which routers are mounted where to understand the routing topology
- **Path variable handling**: Properly merge route parameters across nested levels (e.g., `/api/:version/users/:id`)
- **Route hierarchy visualization**: Provide structural information about how routes are organized for documentation and debugging
- **Circular dependency detection**: Safely handle edge cases where routers might reference each other

## Capabilities

### New Capabilities
- `nested-route-resolution`: Parse and resolve nested router mounts to build complete hierarchical paths from fragmented route definitions
- `prefix-chain-composition`: Combine multiple mount prefixes across files and nested routers into the final resolved endpoint path
- `route-hierarchy-tracking`: Track and expose the mount relationships and hierarchy structure of the routing graph
- `mount-validation`: Detect and report routing configuration issues like unmounted routers or circular mount patterns

### Modified Capabilities
- `api-scanning`: Enhanced to support full path resolution through routing hierarchy instead of just collecting raw route definitions

## Impact

- **Code modified**:
  - `src/resolver/buildRouteTree.ts` - core route hierarchy resolution
  - `src/parser/mountParser.ts` - improve mount detection
  - `src/types/scanner.types.ts` - add hierarchy-related types
  - `src/scanner.ts` - integrate full path resolution into pipeline
- **New files**: Route hierarchy tracking utilities, mount relationship mapper
- **API changes**: Endpoint.path now contains fully resolved paths; new optional metadata for mount info
- **Breaking**: None (backward compatible; routes now have more accurate paths)
- **Output**: Endpoints now show complete `/api/v1/users/:id` paths instead of just `/:id`
