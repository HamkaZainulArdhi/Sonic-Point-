## ADDED Requirements

### Requirement: Compose multiple mount prefixes into final endpoint path
The scanner SHALL accumulate all prefix segments from nested `app.use()` and `router.use()` calls in the correct order and combine them with the terminal route path to produce the complete endpoint path.

#### Scenario: Two-level prefix composition
- **WHEN** app.use('/api', apiRouter) and apiRouter.use('/v1', v1Router) and v1Router.get('/users', handler)
- **THEN** final path is `/api/v1/users`

#### Scenario: Mix prefixes with slashes
- **WHEN** app.use('/api') and router.use('/v1/') and route defined as 'users'
- **THEN** scanner properly handles slash normalization and produces `/api/v1/users`

#### Scenario: Prefix with path parameters
- **WHEN** app.use('/api/:version', versionRouter) where versionRouter contains router.use('/resources/:resourceId', resourceRouter)
- **THEN** final path includes both parameters in correct order: `/api/:version/resources/:resourceId`

#### Scenario: Deeply nested prefixes
- **WHEN** 4+ levels of nested router.use() calls with prefixes
- **THEN** scanner correctly combines all prefixes without truncation or reordering

### Requirement: Handle empty and root-level mounts
The scanner SHALL correctly process mounts with empty prefixes, root prefixes, or root routes without duplicate slashes or path corruption.

#### Scenario: Empty prefix mount
- **WHEN** app.use('', router) or app.use(router) with no prefix
- **THEN** paths continue from parent prefix without corruption

#### Scenario: Root route in nested router
- **WHEN** nested router defines router.get('/', handler) or router.post('', handler)
- **THEN** final path equals the parent prefix without double slashes
