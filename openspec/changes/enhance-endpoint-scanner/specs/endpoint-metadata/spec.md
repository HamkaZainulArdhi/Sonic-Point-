## ADDED Requirements

### Requirement: Scanner extracts middleware chain for each endpoint
The scanner SHALL capture all middleware functions that apply to an endpoint in order, distinguishing between named middleware, inline middleware, and final handlers.

#### Scenario: Extract ordered middleware
- **WHEN** scanning `app.post('/submit', validateInput, checkAuth, submitHandler)`
- **THEN** endpoint includes middleware array: ['validateInput', 'checkAuth'] and controller: 'submitHandler'

#### Scenario: Handle endpoint without middleware
- **WHEN** scanning `app.get('/public', getHandler)`
- **THEN** endpoint has empty middleware array and controller: 'getHandler'

#### Scenario: Handle inline middleware functions
- **WHEN** scanning `app.put('/update', (req,res,next) => {...}, updateHandler)`
- **THEN** endpoint captures inline function reference in middleware chain

### Requirement: Scanner captures validation schema references
The scanner SHALL detect validation schema bindings (e.g., Joi, Zod, Yup validators) that are referenced in middleware or route definitions.

#### Scenario: Detect Joi validation reference
- **WHEN** scanning `app.post('/user', validateBody(userSchema), createUser)`
- **THEN** endpoint metadata includes validation schema reference: 'userSchema'

#### Scenario: Detect inline validation
- **WHEN** scanning `router.post('/item', (req,res) => { joi.validate(req.body) })`
- **THEN** endpoint notes validation presence in description

### Requirement: Scanner identifies controller function names
The scanner SHALL extract and store the name of the final request handler (controller) for each endpoint to enable tracing to controller implementations.

#### Scenario: Named controller function
- **WHEN** scanning `app.get('/dashboard', getDashboard)`
- **THEN** endpoint includes controller: 'getDashboard'

#### Scenario: Anonymous controller function
- **WHEN** scanning `app.post('/api', (req, res) => { ... })`
- **THEN** endpoint has controller: '<anonymous>'

### Requirement: Endpoint metadata is optional
The scanner SHALL provide endpoint metadata (middleware, controller, validation) as optional fields on the Endpoint object to maintain backward compatibility with existing code that doesn't use metadata.

#### Scenario: Existing consumers still work
- **WHEN** existing code reads endpoint.method and endpoint.path
- **THEN** it continues to work without parsing new optional metadata fields

#### Scenario: New code can access metadata
- **WHEN** new code accesses endpoint.middlewares or endpoint.controller
- **THEN** it retrieves extracted metadata when available
