## Why

Sonic Point already has basic endpoint scanning, but developers face recurring friction: "Where is the login endpoint actually defined?" "Which file mounts the user routes?" "How many active endpoints exist?" The current scanner finds endpoints but lacks the intelligence needed for real-world usage. This enhancement transforms the scanner from a basic route lister into an API intelligence engine that understands routing graph depth, resolves complex nested routes, and provides actionable endpoint discovery.

## What Changes

- **Enhanced endpoint detection**: Improve parsing to handle complex Express patterns (`.route()` chaining, middleware ordering, controller resolution)
- **Routing graph intelligence**: Provide hierarchical route information showing prefix chains and mount paths
- **Endpoint metadata enrichment**: Extract and surface auth requirements, middleware signatures, parameter types, and validation schema references
- **Smart entry point detection**: Improve algorithm for identifying actual entry files vs. isolated route files
- **Output organization**: Group endpoints by logical hierarchy (by prefix, by feature, by file) for easier navigation
- **Duplicate and dead route detection**: Flag unmounted routes and duplicate endpoints to prevent confusion

## Capabilities

### New Capabilities
- `endpoint-discovery`: Automatically scan backend source code (Express.js) and build a complete map of all HTTP endpoints with their methods, paths, and hierarchical mount structure
- `endpoint-metadata`: Extract rich metadata for each endpoint including middlewares, controllers, validation schemas, and authentication requirements
- `routing-intelligence`: Build and traverse a complete routing graph showing how prefixes are nested and composed across files
- `endpoint-validation`: Detect and report unmounted routes, duplicates, and potential configuration issues

### Modified Capabilities
- `api-scanning`: The existing core scanning pipeline enhanced with improved route graph resolution and metadata enrichment

## Impact

- **Code modified**: 
  - `src/scanner.ts` - enhance route tree building
  - `src/parser/` - extend endpoint and import parsing
  - `src/resolver/` - improve routing graph resolution
  - `src/types/` - extend Endpoint type with metadata
- **New files**: May add metadata extractors and validation utilities
- **API changes**: Endpoint type gains metadata fields
- **Breaking**: Endpoint output format will include new optional fields (backward compatible)
- **Dependencies**: May require additional Babel plugins for advanced pattern detection
