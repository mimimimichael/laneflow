# Spec Delta

## ADDED Requirements

### Requirement: Right-to-left pages
On right-to-left pages the flow SHALL mirror its horizontal axis: horizontal lanes SHALL start at the right and scroll toward the left, and vertical lanes SHALL count from the right. Looping, drift, scrolling to an item and the mouse wheel SHALL work as on left-to-right pages.

#### Scenario: Mirrored lanes
- **WHEN** the same flow is shown on a left-to-right and on a right-to-left page, before and after scrolling to an item, with and without looping
- **THEN** both show the same items at mirrored positions

#### Scenario: Mouse wheel over right-to-left lanes
- **WHEN** a vertical wheel moves horizontal lanes on a right-to-left page forward
- **THEN** the lanes scroll toward the left

#### Scenario: Drift on right-to-left pages
- **WHEN** horizontal lanes drift forward on a right-to-left page, with either engine
- **THEN** items move toward the right, where the lanes start
