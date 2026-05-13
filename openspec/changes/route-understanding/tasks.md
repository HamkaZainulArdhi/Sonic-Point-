## 1. Type System and Data Structures

- [ ] 1.1 Define Mount type to track parent router, prefix, and child files
- [ ] 1.2 Create RouteNode type to represent position in routing hierarchy
- [ ] 1.3 Create RoutingGraph type as main data structure (nodes, mounts, edges)
- [ ] 1.4 Extend Endpoint type with optional hierarchy metadata (depth, parentFile, mountPrefix)
- [ ] 1.5 Create ValidationIssue type for circular mounts, unresolved imports, unused routes

## 2. Graph Building Infrastructure

- [ ] 2.1 Create mountGraphBuilder.ts module to construct routing graph structure
- [ ] 2.2 Implement traversal from entry files following imports and mounts
- [ ] 2.3 Implement visited set tracking to detect circular mount patterns
- [ ] 2.4 Build graph nodes for each router with metadata (file, exports)
- [ ] 2.5 Create edges between routers representing mount relationships
- [ ] 2.6 Add validation checks during graph building (unresolved imports, unused routers)

## 3. Path Resolution Engine

- [ ] 3.1 Create pathResolver.ts module for computing complete paths from graph
- [ ] 3.2 Implement prefix composition algorithm to merge multiple mount prefixes
- [ ] 3.3 Handle path parameter merging across hierarchy levels (e.g., /:version/users/:id)
- [ ] 3.4 Implement slash normalization (avoid //, maintain consistency)
- [ ] 3.5 Create path caching to avoid recomputing for performance

## 4. Mount and Import Handling

- [ ] 4.1 Enhance mountParser.ts to extract mount details (prefix, target variable/module)
- [ ] 4.2 Improve importParser.ts to track all import/require statements with paths
- [ ] 4.3 Implement import resolution to follow relative paths and resolve modules
- [ ] 4.4 Handle CommonJS require() resolution
- [ ] 4.5 Handle ES6 import statement resolution
- [ ] 4.6 Create error handling for unresolved imports with clear messages

## 5. Route Tree Building Integration

- [ ] 5.1 Refactor buildRouteTree.ts to use routing graph as intermediate structure
- [ ] 5.2 Build graph first, then traverse to generate endpoints with full paths
- [ ] 5.3 Update endpoint generation to use resolved paths from graph
- [ ] 5.4 Attach hierarchy metadata to endpoints
- [ ] 5.5 Preserve deduplication logic but enhance for hierarchy awareness

## 6. Validation and Issue Reporting

- [ ] 6.1 Detect circular mount cycles using depth-first search
- [ ] 6.2 Identify unused route files (defined but never mounted)
- [ ] 6.3 Report unresolved imports with file and line information
- [ ] 6.4 Flag duplicate mounts (same router mounted multiple times)
- [ ] 6.5 Create unified validation report structure
- [ ] 6.6 Ensure validation issues don't block endpoint discovery

## 7. Scanner Pipeline Update

- [ ] 7.1 Update scanEndpoints() to use routing graph builder
- [ ] 7.2 Update return type to include optional routing graph metadata
- [ ] 7.3 Include validation issues in results alongside valid endpoints
- [ ] 7.4 Add configuration options for including/excluding validation issues
- [ ] 7.5 Maintain backward compatibility with existing Endpoint interface

## 8. Testing

- [ ] 8.1 Create test fixtures for single-level nested routing
- [ ] 8.2 Create test fixtures for multi-level nested routing (3+ levels)
- [ ] 8.3 Create test fixtures with path parameters at multiple hierarchy levels
- [ ] 8.4 Create test fixtures for circular mount patterns
- [ ] 8.5 Add unit tests for mount graph building
- [ ] 8.6 Add unit tests for path resolution and prefix composition
- [ ] 8.7 Add integration tests for full nested routing scenarios
- [ ] 8.8 Add tests for validation issue detection
- [ ] 8.9 Test backward compatibility with existing code
- [ ] 8.10 Add edge case tests (empty prefixes, root mounts, slash normalization)

## 9. CLI and Output Integration

- [ ] 9.1 Update renderer to display complete paths with hierarchy information
- [ ] 9.2 Add optional hierarchy tree visualization in output
- [ ] 9.3 Display validation issues in scan report
- [ ] 9.4 Add verbosity flag for detailed hierarchy information
- [ ] 9.5 Add option to show/hide validation warnings

## 10. Documentation and Cleanup

- [ ] 10.1 Update README.md with examples of complete path resolution
- [ ] 10.2 Document routing graph structure and hierarchy metadata
- [ ] 10.3 Add examples of complex nested routing in documentation
- [ ] 10.4 Document validation issues and how to resolve them
- [ ] 10.5 Update code comments explaining path resolution algorithm
- [ ] 10.6 Verify all tests pass and check for regressions
- [ ] 10.7 Performance validation with large routing hierarchies
