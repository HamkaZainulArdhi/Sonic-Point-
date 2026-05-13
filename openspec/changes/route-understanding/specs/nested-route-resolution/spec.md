## ADDED Requirements

### Requirement: Scanner resolves nested route definitions to complete paths
The scanner SHALL follow import and mount chains to construct complete endpoint paths for routes defined in separate files and mounted hierarchically, instead of returning only the local route path segment.

#### Scenario: Single-level nested route
- **WHEN** routes/users.ts defines `router.get('/:id', handler)` and app.ts mounts it with `app.use('/api/users', userRoutes)`
- **THEN** the scanner returns endpoint with path `/api/users/:id`, not just `/:id`

#### Scenario: Multi-level nested routers
- **WHEN** app mounts `/api` → v1Router mounts `/v1` → usersRouter mounts at root `router.get('/:id', handler)`
- **THEN** the scanner composes all prefixes and returns `/api/v1/:id`

#### Scenario: Route parameters at multiple hierarchy levels
- **WHEN** app.use('/api/:version', versionRouter) and versionRouter contains `/users/:userId/posts`
- **THEN** the scanner produces final path `/api/:version/users/:userId/posts`

### Requirement: Scanner traces import statements to follow router definitions
The scanner SHALL resolve ES6 `import` and CommonJS `require` statements to locate router definitions across project files, enabling path reconstruction from fragmented route definitions.

#### Scenario: ES6 import resolution
- **WHEN** app imports `import { userRoutes } from './routes/users.js'` and then uses `app.use('/users', userRoutes)`
- **THEN** scanner locates the actual router definition in routes/users.js and builds the full path

#### Scenario: Require statement resolution
- **WHEN** app requires `const authRouter = require('./auth.js')` and mounts it
- **THEN** scanner resolves the required module and traces routes defined in that file

### Requirement: Scanner identifies entry point files
The scanner SHALL determine which files serve as application entry points (files that mount routers to the app object) to start path reconstruction from the correct root.

#### Scenario: Identify app.ts as entry point
- **WHEN** a file contains `const app = express()` and `app.use(...)` calls
- **THEN** scanner identifies this as the entry file and uses it as the root for path resolution

#### Scenario: Handle multiple entry points
- **WHEN** a project has multiple entry points (e.g., API app and Admin app)
- **THEN** scanner traces from each entry point separately to build complete endpoint map
