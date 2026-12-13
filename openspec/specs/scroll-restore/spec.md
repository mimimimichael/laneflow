# scroll-restore Specification

## Purpose

Defines how a flow reports its reading position and restores it later, for back navigation and restarts.

## Requirements

### Requirement: Reading position
The flow SHALL report its reading position as the key of the first visible item and that item's offset from the start of the viewport, and SHALL accept such a position on creation to show the same item at the same offset.

#### Scenario: Back navigation
- **GIVEN** a storefront saved the reading position when the user opened a product
- **WHEN** the user navigates back and the flow is created with the saved position and the same loaded items
- **THEN** the same item is at the same offset in the viewport

#### Scenario: Item no longer loaded
- **WHEN** the flow is created with a position whose key is not among the items
- **THEN** the flow starts at the first item

#### Scenario: Looping flow
- **GIVEN** a looping flow after many repetitions
- **WHEN** its reading position is restored
- **THEN** the same item is at the same offset, without placing the repetitions in between
