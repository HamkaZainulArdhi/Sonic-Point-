## 1. Type System Enhancement

- [ ] 1.1 Extend Endpoint type with optional metadata fields (middlewares, validationSchemas, isUnmounted, sourceLocations)
- [ ] 1.2 Create ValidationIssue type for tracking unmounted routes and duplicates
- [ ] 1.3 Update FileAnalysis type to include validation metadata
- [ ] 1.4 Create types for routing graph (MountInfo, RouteNode) to track hierarchy

## 2. Parser Enhancement for Middleware Detection

- [ ] 2.1 Update endpointParser.ts to capture all middleware arguments (not just first and last)
- [ ] 2.2 Implement middleware chain ordering in parseEndpoints function
- [ ] 2.3 Add logic to distinguish named middleware from handler functions
- [ ] 2.4 Extract and store validation schema references from middleware calls
- [ ] 2.5 Capture controller function names with proper naming for anonymous functions

## 3. Route Tree Resolution Enhancement

- [ ] 3.1 Refactor buildRouteTree to construct full routing graph before endpoint generation
- [ ] 3.2 Implement prefix resolution to build full paths from nested mounts
- [ ] 3.3 Add mount tracking to record which file mounts which router with what prefix
- [ ] 3.4 Handle circular mount detection using visited set
- [ ] 3.5 Implement path variable merging for nested parametric routes

## 4. Validation and Dead Route Detection

- [ ] 4.1 Create validation module to detect unmounted routes
- [ ] 4.2 Implement duplicate detection by method + path comparison
- [ ] 4.3 Track source file and line number information for validation issues
- [ ] 4.4 Create report structure for validation results (unmounted, duplicates, unresolved)
- [ ] 4.5 Ensure validation issues don't block endpoint discovery

## 5. Scanner Pipeline Update

- [ ] 5.1 Update scanEndpoints() return type to include validation results
- [ ] 5.2 Integrate validation checks into scanning pipeline
- [ ] 5.3 Maintain backward compatibility by keeping core endpoint fields
- [ ] 5.4 Add optional flags/filters for including/excluding validation issues
- [ ] 5.5 Test edge cases: circular mounts, unresolved imports, inline middleware

## 6. CLI and Output Integration

- [ ] 6.1 Update renderer to display endpoint metadata (middleware, controller)
- [ ] 6.2 Add optional output format for routing hierarchy
- [ ] 6.3 Display validation issues (unmounted routes, duplicates) in report
- [ ] 6.4 Add verbosity flags for detailed vs. compact output

## 7. Testing

- [ ] 7.1 Create test fixtures for complex routing scenarios (nested routers, parameters, circular mounts)
- [ ] 7.2 Add unit tests for middleware parsing and extraction
- [ ] 7.3 Add integration tests for full scanning pipeline with metadata
- [ ] 7.4 Add validation tests for unmounted route detection
- [ ] 7.5 Test backward compatibility with existing code
- [ ] 7.6 Add edge case tests (anonymous functions, inline middleware, missing imports)

## 8. Documentation and Cleanup

- [ ] 8.1 Update README.md with new metadata features in scan output
- [ ] 8.2 Document Endpoint type changes and optional fields
- [ ] 8.3 Add examples of complex routing scenarios to documentation
- [ ] 8.4 Document validation issue reporting format
- [ ] 8.5 Update code comments for enhanced resolver logic
- [ ] 8.6 Verify all tests pass and no regressions in existing functionality
