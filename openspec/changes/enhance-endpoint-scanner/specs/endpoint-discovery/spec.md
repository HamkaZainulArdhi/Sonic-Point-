## ADDED Requirements

### Requirement: Scanner detects all HTTP method endpoints
The scanner SHALL automatically detect all Express.js route definitions using HTTP methods (GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD) by parsing Abstract Syntax Trees (AST) from JavaScript and TypeScript source files.

#### Scenario: Detect simple route definition
- **WHEN** a file contains `app.get('/users', controllerFn)` or `router.post('/items', handlerFn)`
- **THEN** the scanner detects it as an endpoint with method and path

#### Scenario: Detect chained route definitions
- **WHEN** a file contains `router.route('/resource').get(handler1).post(handler2)`
- **THEN** the scanner detects both GET and POST endpoints with the same path

#### Scenario: Detect route with middleware
- **WHEN** a file contains `app.post('/login', authMiddleware, loginController)`
- **THEN** the scanner detects the endpoint with middleware listed in order

### Requirement: Scanner finds all code files in project
The scanner SHALL locate all `.js`, `.ts`, `.jsx`, and `.tsx` files in the project root and subdirectories, excluding standard non-code directories (node_modules, dist, build, coverage, .git).

#### Scenario: Scan project directory
- **WHEN** scanner runs against a project directory
- **THEN** it traverses all subdirectories and collects all code files

#### Scenario: Exclude ignored directories
- **WHEN** scanning encounters node_modules, dist, or build directories
- **THEN** it skips them and does not scan contents

### Requirement: Scanner handles import and require statements
The scanner SHALL resolve module dependencies by parsing `import` (ES6) and `require` (CommonJS) statements to understand router and controller references across files.

#### Scenario: Resolve named imports
- **WHEN** a file imports `import { userRoutes } from './routes/users.js'`
- **THEN** the scanner can trace route definitions from that imported file

#### Scenario: Resolve require statements
- **WHEN** a file uses `const authRouter = require('./auth.js')`
- **THEN** the scanner resolves the imported module and analyzes its exports

### Requirement: Scanner identifies entry points
The scanner SHALL identify which files serve as routing entry points (files that mount routers or define root-level routes) versus route definition files, to determine which endpoints are actually active.

#### Scenario: Identify file with app.use() mounts
- **WHEN** a file contains `app.use('/api', apiRouter)` mounting other routers
- **THEN** the scanner marks it as an entry point

#### Scenario: Distinguish route definition file
- **WHEN** a file only defines routes locally (`router.get('/users', ...)`) but is not mounted
- **THEN** the scanner considers it a route file, not an entry point, until it's mounted by another file
