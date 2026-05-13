## ADDED Requirements

### Requirement: Scanner builds complete routing graph
The scanner SHALL construct a hierarchical routing graph by following app.use() and router.use() mount statements to understand how route prefixes compose across files and nested routers.

#### Scenario: Resolve single-level nested prefix
- **WHEN** scanning app.use('/api', apiRouter) with apiRouter containing router.get('/users', handler)
- **THEN** resulting endpoint has full path: '/api/users'

#### Scenario: Resolve multi-level nested prefixes
- **WHEN** app.use('/api', v1Router) → router.use('/v1', usersRouter) → router.get('/:id', handler)
- **THEN** resulting endpoint path is '/api/v1/:id'

#### Scenario: Combine prefixes with path variables
- **WHEN** app.use('/api/:version', versionRouter) with versionRouter mounting '/users/:userId/posts'
- **THEN** endpoint combines all path segments: '/api/:version/users/:userId/posts'

### Requirement: Scanner handles circular and duplicate mount detection
The scanner SHALL detect and avoid infinite loops when routers are mounted in circular patterns, and identify duplicate routes across different mount paths.

#### Scenario: Detect circular mount
- **WHEN** router A mounts router B and router B mounts router A
- **THEN** scanner tracks visited mounts and breaks the cycle

#### Scenario: Flag duplicate endpoints
- **WHEN** same route path/method is defined in multiple mounted routers
- **THEN** scanner identifies duplicates and reports them

### Requirement: Scanner provides full resolution path for each endpoint
The scanner SHALL resolve and store the complete end-to-end path for each endpoint including all prefixes from app.use() and router.use() mounts.

#### Scenario: Retrieve full path from complex hierarchy
- **WHEN** querying an endpoint from deeply nested router structure
- **THEN** endpoint.path contains the fully resolved path including all prefixes

#### Scenario: Path includes route parameters
- **WHEN** hierarchy has both mount parameters and route parameters
- **THEN** full path preserves order of all parameters

### Requirement: Scanner identifies mount relationships
The scanner SHALL track which file mounts which router and with what prefix, enabling visualization of routing structure and identification of orphaned routes.

#### Scenario: Trace mount source
- **WHEN** analyzing endpoint in usersRouter
- **THEN** can identify that app (in server.js) mounted it with prefix '/api/users'

#### Scenario: Identify unmounted routers
- **WHEN** analyzing a router file that is never mounted by any entry file
- **THEN** scanner flags routes in that file as potentially dead code
