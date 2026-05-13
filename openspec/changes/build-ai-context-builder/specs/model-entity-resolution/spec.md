## ADDED Requirements

### Requirement: Resolve model usage from services
The system SHALL detect model or entity usage from service and controller code when common database access patterns are present.

#### Scenario: Service uses direct model call
- **WHEN** `lahanService.create` calls `LahanModel.create`
- **THEN** the graph links the service to the `LahanModel` model node

#### Scenario: Service uses Prisma model access
- **WHEN** a service calls `prisma.lahan.create`
- **THEN** the graph links the service to a `Lahan` or `lahan` entity node

### Requirement: Detect read and write intent
The system SHALL classify model/entity access as read or write when the called method indicates the intent.

#### Scenario: Create method indicates write
- **WHEN** a service calls `User.create` or `prisma.user.create`
- **THEN** the graph records a write relationship to the User entity

#### Scenario: Find method indicates read
- **WHEN** a service calls `User.findOne` or `prisma.user.findUnique`
- **THEN** the graph records a read relationship to the User entity

### Requirement: Represent entity relationships when discoverable
The system SHALL represent entity relationships when they can be discovered from model definitions or ORM schema files.

#### Scenario: Model contains relation field
- **WHEN** a model definition declares that `Lahan` belongs to `User`
- **THEN** the graph records a relationship between the Lahan and User entities
