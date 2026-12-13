# Spec Delta

## ADDED Requirements

### Requirement: Extras that follow the root font size
The function that returns an item's extra size SHALL receive the root font size in pixels. The runtime SHALL measure it and recompute the layout when it changes. Server rendering and the pure layout functions SHALL use 16 pixels unless told otherwise.

#### Scenario: Extra in rem
- **GIVEN** `getExtra` returns `1.5 * rem`
- **WHEN** the layout is computed with the default root font size
- **THEN** each item's extra is 24 pixels

#### Scenario: Root font size changes at runtime
- **WHEN** the user changes the root font size while a flow is shown
- **THEN** the flow recomputes its layout with the new size
