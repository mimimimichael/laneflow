# Spec Delta

## ADDED Requirements

### Requirement: Looping that cannot start
When looping is enabled but can never start, because the source is not marked exhausted and no request for more items is possible, the flow SHALL report it with a development warning.

#### Scenario: Loop without exhausted
- **GIVEN** looping is enabled and no request handler is set
- **WHEN** the source is not marked exhausted
- **THEN** a development warning explains that looping starts only once the source is exhausted
