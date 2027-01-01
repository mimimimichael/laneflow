# drift Specification

## Purpose

Defines drift: autonomous motion of lanes that runs without user input, typically on unattended screens and storefronts.

## Requirements

### Requirement: Per-lane drift
When drift is enabled, each lane SHALL move along its main axis at its own configurable speed and direction. A lane MAY drift against the direction of other lanes or not drift at all.

#### Scenario: Opposite lanes
- **GIVEN** 3 vertical lanes with drift speeds +30, -30 and +30 px/s
- **WHEN** one second passes without user input
- **THEN** lanes 0 and 2 have moved 30px forward and lane 1 has moved 30px backward

### Requirement: Independent lanes when speeds differ
When lanes drift at different speeds, unless the application chooses a placement explicitly, the layout SHALL use round-robin placement so that lanes can move apart without bound while memory stays flat. When all lanes drift at the same speed, balanced placement SHALL be kept.

#### Scenario: Opposite lanes running for days
- **GIVEN** lanes drifting at +40 and -40 px/s in a looping flow
- **WHEN** the flow runs for an accelerated equivalent of 7 days
- **THEN** memory use is flat and every lane stays covered with items

#### Scenario: Same speed everywhere
- **GIVEN** all lanes drift at 30 px/s
- **THEN** items are placed into the lane that ends first

### Requirement: User input pauses drift
Any user interaction with the layout (pointer down, touch, wheel, keyboard scrolling, hover where hover exists, focus inside the layout) SHALL pause drift immediately, unless `drift.ignoreInput` is true, in which case user input SHALL neither pause nor hold drift while items and scrolling stay usable. Lasting interactions (hover, focus, a pressed pointer) SHALL hold drift only while they show activity: a hold without activity for a configurable maximum time SHALL end, and the idle delay then applies as usual. Turning `ignoreInput` on while a hold or idle delay is active SHALL resume drift at once, easing in from where the lanes are.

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

#### Scenario: Input ignored
- **GIVEN** drift with `ignoreInput: true`
- **WHEN** the user touches, clicks, hovers, focuses, wheels or presses keys inside the flow
- **THEN** lanes keep drifting without pausing or holding

#### Scenario: Ignoring input turned on during a hold
- **GIVEN** drift held by a hover or focus with `ignoreInput: false`
- **WHEN** `ignoreInput` becomes true
- **THEN** drift eases back in at once from where the lanes are

### Requirement: Drift resumes after idle
After user interaction ends, drift SHALL resume once a configurable idle delay has passed, easing from rest to its speed instead of jumping.

#### Scenario: Resume after idle delay
- **GIVEN** an idle delay of 5 seconds
- **WHEN** the user stops interacting and 5 seconds pass with no further input
- **THEN** drift accelerates smoothly back to its configured speeds

### Requirement: Programmatic pause
Drift SHALL be pausable and resumable through the public API, independently of user interaction, also when `ignoreInput` is true.

#### Scenario: Paused by the host app
- **WHEN** the host application pauses drift
- **THEN** drift stays paused even after the idle delay passes, until the application resumes it

#### Scenario: Paused by the host app with input ignored
- **GIVEN** drift with `ignoreInput: true`
- **WHEN** the host application pauses drift and later resumes it
- **THEN** drift stops while paused and eases back in on resume

### Requirement: Reduced motion
When the user's system requests reduced motion, drift SHALL be off by default; the host application MAY opt back in explicitly.

#### Scenario: Reduced motion preference
- **GIVEN** the operating system's reduced-motion setting is on
- **WHEN** a layout with drift enabled mounts
- **THEN** no lane drifts unless the application explicitly overrides the preference

### Requirement: Drift engines
Drift SHALL run on the compositor by default, moving cells with Web Animations so the main thread works only when cells mount or leave. A frame engine that moves cells from the main thread SHALL be selectable and SHALL run where Web Animations are missing or where drift is faster than one viewport per update interval. Both engines SHALL behave the same in every drift scenario.

#### Scenario: Default engine
- **WHEN** a flow drifts with default options in a browser with Web Animations
- **THEN** its cells are moved by running animations, not by per-frame style writes

#### Scenario: Frame engine selected
- **WHEN** a flow drifts with `drift.engine` set to `'frame'`
- **THEN** its cells carry no animations and move from the frame loop

#### Scenario: Very fast drift
- **WHEN** the fastest lane drifts more than one viewport per update interval
- **THEN** the frame engine runs

#### Scenario: Same behavior in both engines
- **WHEN** the drift scenarios run with each engine
- **THEN** each passes

#### Scenario: Hidden tab
- **GIVEN** the compositor engine drives drift
- **WHEN** the tab is hidden for a while and shown again
- **THEN** drift continues from where it was when the tab was hidden

#### Scenario: End of content without looping
- **GIVEN** a non-looping flow whose drift reaches the end of its content
- **WHEN** drift continues
- **THEN** each lane stops with its last item at the end of the viewport

### Requirement: Speed changes during drift
Changing the drift speed, the lane factors or the easing while lanes drift SHALL continue the motion from where each lane is, at the new speed, in every engine, without a jump.

#### Scenario: Faster tempo while drifting
- **WHEN** lanes have drifted at 100 px/s for 10 seconds and the speed changes to 200 px/s
- **THEN** every lane stays where it is at the moment of the change and moves on at 200 px/s

#### Scenario: Change during the ease-in
- **WHEN** the speed changes while drift is still easing in after a rest
- **THEN** the lanes keep their position and finish easing in towards the new speed

### Requirement: Tempo helper
`@laneflow/core` SHALL export `bpmToSpeed(bpm, distancePerBeat)`, which returns the drift speed in pixels per second that covers `distancePerBeat` pixels per beat at `bpm` beats per minute.

#### Scenario: Converting a tempo
- **WHEN** `bpmToSpeed(120, 300)` is called
- **THEN** it returns `600`

#### Scenario: Invalid tempo
- **WHEN** `bpm` or `distancePerBeat` is negative, `NaN` or infinite
- **THEN** it returns `0`

### Requirement: Drift on a busy main thread
With the compositor engine, lanes SHALL stay filled while the main thread is blocked for less than one update interval (500 ms, or 250 ms with impression tracking), also without overscan.

#### Scenario: Blocked main thread
- **WHEN** lanes drift in opposite directions without overscan and impression tracking, and the main thread is blocked for 400 ms
- **THEN** no lane shows a hole
