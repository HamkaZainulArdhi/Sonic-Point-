## Why

Validation schemas in backend projects contain rich information about what data endpoints expect, but this information is invisible to Sonic Point. Without schema analysis, the system knows "endpoint /users expects a POST request" but not "email field is required, password must be 8+ characters, role must be admin or user". This limits API documentation quality, breaks automatic test generation, and reduces AI context understanding. Schema validation understanding bridges this gap by extracting and exposing detailed validation rules.

## What Changes

- **Multi-library schema parsing**: Parse Joi, Zod, and Yup schemas to extract validation rules (currently only basic structure)
- **Constraint extraction**: Extract and represent validation constraints (required, min/max length, patterns, enums, custom rules)
- **Field requirement analysis**: Determine which fields are required, optional, or conditionally required
- **Data type inference**: Infer specific data types from schema definitions (string, number, boolean, date, email, etc.)
- **Enum and choice extraction**: Identify allowed values and choice constraints (role: admin|user)
- **Nested validation rules**: Understand validation rules for nested objects and arrays
- **Custom validator detection**: Identify and track custom validation functions
- **Validation error messages**: Extract custom error messages for better error documentation
- **Rule composition understanding**: Understand how validation rules are combined and chained

## Capabilities

### New Capabilities
- `joi-schema-parsing`: Deep parsing of Joi schemas to extract all validation rules, constraints, and metadata
- `zod-schema-parsing`: Deep parsing of Zod schemas to extract validation logic and constraints
- `yup-schema-parsing`: Deep parsing of Yup schemas to extract validation specifications
- `validation-rule-extraction`: Extract individual validation rules from parsed schemas (required, length, pattern, enum, etc.)
- `constraint-representation`: Represent and normalize validation constraints in a library-agnostic format
- `conditional-validation-detection`: Identify and track conditional validation rules (field required if another field has value)
- `custom-validator-analysis`: Analyze and document custom validation functions
- `validation-error-documentation`: Extract and include custom error messages with validation rules

### Modified Capabilities
- `schema-structure-analysis`: Enhanced to include deep constraint and validation rule extraction (not just field names/types)
- `endpoint-metadata`: Extended to include detailed validation rules for better endpoint understanding

## Impact

- **Code modified**:
  - `src/parser/` - new deep schema parsers for Joi, Zod, Yup
  - `src/types/` - new constraint and validation rule types
  - `src/scanner.ts` - integrate deep schema analysis
  - `src/resolver/` - enhance schema context resolution
- **New files**: Joi parser, Zod parser, Yup parser, constraint analyzer, rule extractor
- **API changes**: Schema and Endpoint types extend with constraint/rule information
- **Breaking**: None (new fields are optional)
- **Dependencies**: May use additional validation library introspection
- **Output**: Endpoints include detailed validation rules (not just schema name)
