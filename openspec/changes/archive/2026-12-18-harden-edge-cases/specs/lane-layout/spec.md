# Spec Delta

## ADDED Requirements

### Requirement: Lanes too narrow
When the container's cross size leaves lanes under one pixel across for the lane count, gap and padding, a development warning SHALL say so once per layout and name what to change. A container without a size SHALL NOT trigger it.

#### Scenario: Container narrower than its gaps
- **WHEN** a flow with four lanes and a 10px gap shrinks to 30px across
- **THEN** one development warning says the lanes are too narrow and suggests fewer lanes, breakpoints, or a smaller gap or padding

#### Scenario: Options that leave no room
- **WHEN** the gap is changed so that the lanes of a 300px container would be under a pixel across
- **THEN** one development warning says the lanes are too narrow
