# Spec Delta

## ADDED Requirements

### Requirement: Takeover of server items
When the client runtime takes over server-rendered items, it SHALL pass each of them to the item renderer once, marked as hydrating, so that behavior can be attached without replacing the markup. A server item whose identity does not match the client's item at the same position SHALL be replaced by a freshly rendered one, with a development warning.

#### Scenario: Attaching listeners
- **WHEN** the runtime takes over 16 server-rendered items
- **THEN** the renderer is called once for each of them, marked as hydrating, and the elements stay in the document

#### Scenario: Changed data
- **GIVEN** the server rendered item "p-3" at position 3
- **WHEN** the client's item at position 3 is "p-9"
- **THEN** the server element is replaced by a rendered "p-9" and a development warning names the mismatch
