# Spec Delta

## MODIFIED Requirements

### Requirement: Feed semantics
The layout SHALL expose feed semantics for infinite content, and SHALL indicate to assistive technology when more items are loading, including while the feed is still empty but may receive items.

#### Scenario: Loading more items
- **WHEN** a request for more items is pending
- **THEN** the layout is marked busy for assistive technology until the items arrive

#### Scenario: Empty feed waiting for its first items
- **GIVEN** a flow with no items that is not exhausted and can request items
- **WHEN** it is shown, on the server or in the browser
- **THEN** it is marked busy, and stays busy until items arrive or the source is exhausted

### Requirement: Repeated items are hidden from assistive technology
Repetitions created by looping SHALL be hidden from assistive technology and kept out of the tab order, so the same item is not announced or reached twice, but SHALL stay fully usable with a pointer.

#### Scenario: Looped repetition
- **WHEN** item 1 is shown again after item 500 by looping
- **THEN** the repetition is not exposed to assistive technology

#### Scenario: Clicking a repetition
- **GIVEN** a short looping catalog where item 1 and a repetition of it are both on screen
- **WHEN** the user clicks or taps a link inside the repetition
- **THEN** the link activates exactly as it does in the original

#### Scenario: Tab order skips repetitions
- **WHEN** focus moves with Tab through a looping flow that shows repetitions
- **THEN** no focusable element inside a hidden repetition receives focus

#### Scenario: Focus moves into a repetition by pointer
- **WHEN** a click moves focus into a repetition
- **THEN** that repetition is exposed instead of the other copy, so focus is never inside hidden content
