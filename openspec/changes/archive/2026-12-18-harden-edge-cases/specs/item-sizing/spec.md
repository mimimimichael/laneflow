# Spec Delta

## ADDED Requirements

### Requirement: Missing items
Entries of the items that are `null` or `undefined` SHALL be skipped: they SHALL take no slot, no space and no gap, SHALL NOT be passed to any callback, and SHALL NOT crash the layout. The index reported for every other item SHALL stay its position in the items array. In development builds a warning naming the first missing entry SHALL be emitted.

#### Scenario: Null between items
- **WHEN** the items contain `null` and `undefined` between products
- **THEN** the products are laid out exactly as without the missing entries, every callback and rect reports each product's index in the items array, and one development warning names the first missing entry

#### Scenario: Looping with missing entries
- **WHEN** a looping flow's items start and end with `null`
- **THEN** only the present items repeat, with their indices in the items array

#### Scenario: Server rendering with missing entries
- **WHEN** the first screen is rendered on the server from items that contain `null`
- **THEN** the cells hold the first present items, numbered by slot, with the indices of the items array

### Requirement: Crisp item edges
The runtime SHALL place the start and the end of every cell on the device pixel grid, as CSS layout does for boxes, so borders and images are not blurred by fractional positions. The layout, the server output and the sizes passed to the render callback SHALL keep their exact values. While drift moves the lanes, the position along the lanes MAY stay fractional.

#### Scenario: Fractional lane sizes
- **WHEN** items with fractional sizes are shown in lanes with fractional widths
- **THEN** every cell's edges lie on device pixels and neighbouring lanes are the configured gap apart within one device pixel

#### Scenario: Sizes reported to render
- **WHEN** an item's exact size is fractional
- **THEN** the render callback receives the exact size, not the snapped one
