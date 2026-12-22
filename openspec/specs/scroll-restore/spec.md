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

### Requirement: Hidden flows
A flow that loses its box, such as with `display: none` in a tab, SHALL keep its reading position, layout and cells, and SHALL be back at that position when it is shown again. While it has no box, drift and impressions SHALL rest.

#### Scenario: Hidden and shown again
- **WHEN** a flow in its own scroller is scrolled, hidden and shown again, with or without looping
- **THEN** the same items are at the same positions, and no item was rendered again

#### Scenario: Resized while hidden
- **WHEN** the container has another width when the flow is shown again
- **THEN** the first visible item is still the first visible item

#### Scenario: Updated while hidden
- **WHEN** items are appended and options change while the flow is hidden
- **THEN** the flow is shown again at the position it had

#### Scenario: Drift and impressions while hidden
- **WHEN** a drifting flow with impression tracking is hidden for longer than an impression takes, and shown again
- **THEN** no impression was reported meanwhile, and drift continues from where it was
