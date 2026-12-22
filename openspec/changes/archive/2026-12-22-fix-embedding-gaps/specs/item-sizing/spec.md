# Spec Delta

## ADDED Requirements

### Requirement: Duplicate keys
When a cell mounts whose key another item in reach already has, the flow SHALL emit one development warning with both indices. Loop repetitions SHALL NOT count as duplicates.

#### Scenario: Two items with one key
- **WHEN** two items close to each other have the same key
- **THEN** one development warning names the key and both indices

#### Scenario: Repetitions are not duplicates
- **WHEN** a short catalog loops, so an item is mounted more than once
- **THEN** no warning is emitted

### Requirement: Sizing and naming options changed later
Changing `rem` or `getLabel` on a running flow SHALL apply to the items that are already shown.

#### Scenario: Changed on a running flow
- **WHEN** `rem` and `getLabel` change
- **THEN** the visible items get their new sizes and names
