# Spec Delta

## MODIFIED Requirements

### Requirement: User input pauses drift
Any user interaction with the layout (pointer down, touch, wheel, keyboard scrolling, hover where hover exists, focus inside the layout) SHALL pause drift immediately. Lasting interactions (hover, focus, a pressed pointer) SHALL hold drift only while they show activity: a hold without activity for a configurable maximum time SHALL end, and the idle delay then applies as usual.

#### Scenario: Touch during drift
- **WHEN** the user touches a drifting lane
- **THEN** all lanes stop drifting within one frame and the content stays where it was

#### Scenario: Parked mouse cursor
- **GIVEN** a maximum hold time of 30 seconds and an idle delay of 5 seconds
- **WHEN** a mouse cursor rests over the flow without moving
- **THEN** drift resumes 35 seconds after the cursor stopped moving

#### Scenario: Active hover
- **WHEN** the mouse keeps moving over the flow
- **THEN** drift stays paused for as long as it moves

#### Scenario: Stray focus
- **GIVEN** a maximum hold time of 30 seconds
- **WHEN** focus stays inside the flow with no key pressed
- **THEN** drift resumes after the hold time and the idle delay, and focus stays where it is

#### Scenario: Holds turned off
- **GIVEN** a maximum hold time of 0
- **WHEN** a mouse hovers or focus is inside the flow
- **THEN** only the idle delay after the last input pauses drift

#### Scenario: Interaction elsewhere on the page
- **WHEN** the user clicks or releases a pointer outside the flow, or a hold ends that was never active
- **THEN** drift keeps moving without pausing or restarting its idle delay
