# Spec Delta

## MODIFIED Requirements

### Requirement: Complete documentation per framework
The documentation SHALL describe every feature for each supported way of using laneflow (plain JavaScript, React, Vue, Svelte, Web Component) with that framework's code, in a quick start, a guide and an API reference, so a reader never needs another framework's pages.

#### Scenario: Same guide outline in every track
- **WHEN** the guides of the five tracks are compared
- **THEN** they contain the same sections in the same order

#### Scenario: Every option in every reference
- **WHEN** an option is added to or removed from the runtime's options
- **THEN** type checking fails until the option catalog matches, and every framework's API reference lists the catalog's options in that framework's spelling
