# Spec Delta

## ADDED Requirements

### Requirement: Bindings pass on what the app sets
The React and Vue bindings SHALL pass every runtime option on. Optional accessors and callbacks SHALL reach the runtime only while the app sets them, also when they are added or removed after the start.

#### Scenario: No load handler
- **WHEN** a flow that ends within reach is rendered without a load handler, with `loop` but without `exhausted`
- **THEN** it is not marked busy, announces nothing, and warns that looping cannot start; once a handler is set, it is called

#### Scenario: Accessors added and removed later
- **WHEN** `rem`, `getExtra` and `getLabel` are set, changed or removed on a rendered flow
- **THEN** sizes and names of the visible items follow

#### Scenario: New runtime option
- **WHEN** an option is added to the runtime and its docs, but not to a binding
- **THEN** a test fails and names the option

### Requirement: Flows with their own server CSS
The React and Vue bindings SHALL give each flow an identifier of its own when the app sets none, the same on the server and on the client.

#### Scenario: Two flows on one page
- **WHEN** two flows with different lane counts and no `id` are rendered on the server
- **THEN** each is laid out with its own lane count before scripts run
