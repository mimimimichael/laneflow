# Spec Delta

## MODIFIED Requirements

### Requirement: Hydration without layout shift
When the client runtime takes over server-rendered items, no item SHALL change position or size, and the browser SHALL report no layout shift.

#### Scenario: Hydration
- **WHEN** the runtime hydrates a server-rendered flow
- **THEN** every server-rendered item keeps its position and size within one device pixel

#### Scenario: Layout Instability
- **WHEN** the runtime takes over server-rendered items in a browser that reports layout shifts
- **THEN** the reported layout shift is zero
