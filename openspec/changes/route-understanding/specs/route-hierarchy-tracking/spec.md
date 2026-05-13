## ADDED Requirements

### Requirement: Build routing hierarchy graph
The scanner SHALL construct an internal graph representation of the routing hierarchy showing how routers are mounted, enabling traversal of the routing topology and parent-child relationships.

#### Scenario: Track parent router relationship
- **WHEN** app.use('/api', apiRouter) mounts the apiRouter
- **THEN** the graph tracks that apiRouter has parent app with prefix '/api'

#### Scenario: Build multi-level hierarchy
- **WHEN** routers are nested across multiple files (app → apiRouter → usersRouter → postsRouter)
- **THEN** the graph shows complete hierarchy with all parent-child relationships

#### Scenario: Expose hierarchy to consumers
- **WHEN** consumers query endpoint metadata
- **THEN** they can access hierarchy information: parent file, mount point, depth level

### Requirement: Provide hierarchy metadata with endpoints
The scanner SHALL attach optional hierarchy metadata to each endpoint describing its position in the routing tree, enabling developers to understand the organizational structure.

#### Scenario: Include mount context in endpoint
- **WHEN** scanning returns endpoints
- **THEN** each endpoint optionally includes: mount parent, mount prefix, hierarchy depth, sibling routers

#### Scenario: Enable hierarchy visualization
- **WHEN** developers need to visualize routing structure
- **THEN** hierarchy metadata allows rendering tree representation of routes

### Requirement: Support hierarchy introspection
The scanner SHALL provide APIs or data structures to query the routing hierarchy: list children of a router, find root paths, trace route from app to endpoint.

#### Scenario: Query routes under a prefix
- **WHEN** developer asks "show all routes under /api/v1"
- **THEN** scanner can list all nested routes from that mount point

#### Scenario: Trace route origin
- **WHEN** examining an endpoint, developer asks "where does this come from?"
- **THEN** scanner provides chain from app root through all mount points to the endpoint
