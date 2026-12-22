# Spec Delta

## ADDED Requirements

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
