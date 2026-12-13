# Spec Delta

## MODIFIED Requirements

### Requirement: Reference conditions
All performance budgets SHALL be verified in headless Chromium at a fixed main-thread speed, as a regression gate. The speed SHALL be fixed by calibration: each run times a fixed benchmark without throttling and throttles the CPU so that the benchmark takes a fixed target time, whatever CPU the machine has. GPU, rasterization and display behavior are outside the reference.

#### Scenario: Automated measurement
- **WHEN** the performance suite runs in continuous integration
- **THEN** it calibrates CPU throttling to the target, runs in Chromium and fails the build if any budget is exceeded

#### Scenario: Different runner hardware
- **WHEN** the suite runs on a faster or slower CI machine
- **THEN** the throttling rate changes so that the calibration benchmark takes the same time, and the rate is reported with the results

### Requirement: Smooth motion
Drift and user scrolling SHALL render at the display's refresh rate without long tasks (tasks over 50ms) on the main thread. A frame SHALL count as dropped when it takes more than 1.5 times the measured frame interval, so the requirement holds alike at 50, 60, 120 and 144 Hz.

#### Scenario: Five drifting lanes
- **GIVEN** 5 lanes drifting with 10,000 loaded items under reference conditions
- **WHEN** drift runs for 30 seconds
- **THEN** no frame is dropped and no long task is recorded

### Requirement: Flat memory over time
A looping, drifting flow SHALL NOT grow its memory use, its number of DOM nodes or its number of event listeners over time.

#### Scenario: Soak test
- **GIVEN** a looping flow drifting at 60 px/s
- **WHEN** it runs for an accelerated equivalent of 7 days
- **THEN** heap size after garbage collection does not grow beyond normal fluctuation, DOM nodes vary only with the cells in view, and event listeners do not grow

## ADDED Requirements

### Requirement: Real-device check before 1.0
Before the 1.0 release, the performance scenarios SHALL be run on a real low-end device, a budget Android phone or a Raspberry Pi class signage player, and the results published with the release.

#### Scenario: Release 1.0
- **WHEN** version 1.0 is prepared
- **THEN** results from a run on a real low-end device are published with it

### Requirement: Full-frame main-thread cost
The main-thread rendering work per frame during drift (script, style, layout, pre-paint, paint and layerization, measured from a browser trace) SHALL stay under 6ms under reference conditions, with tiles that show an image and a caption, through the core runtime and through the React binding.

#### Scenario: Image tiles drifting
- **GIVEN** 5 lanes drifting with 10,000 image tiles under reference conditions
- **WHEN** a trace is recorded for 5 seconds
- **THEN** the rendering work per frame is under 6ms, for either placement and either binding

### Requirement: Moving cells are not repainted
Drift SHALL move cells without repainting them; paints SHALL come only from new content, such as cells that mount or images that finish decoding.

#### Scenario: Paint share
- **WHEN** image tiles drift for 5 seconds under reference conditions
- **THEN** fewer than 15% of frames contain a paint

### Requirement: Appending through the React binding
Appending 1,000 items through the React binding SHALL take less than 16ms and SHALL NOT drop a frame during drift.

#### Scenario: Next page arrives in React
- **GIVEN** a drifting flow rendered with the React binding
- **WHEN** 1,000 items are appended
- **THEN** the update takes under 16ms and no frame is dropped

### Requirement: Input responsiveness during drift
A click on a drifting flow SHALL reach its next frame within 100ms under reference conditions.

#### Scenario: Clicks while drifting
- **WHEN** the user clicks ten times on a drifting flow of image tiles
- **THEN** every interaction reaches its next frame within 100ms

### Requirement: Server CSS size
The CSS that positions server-rendered items SHALL take at most 300 bytes per item and lane-count range, uncompressed.

#### Scenario: Four lane-count ranges
- **WHEN** 12, 24 or 48 items are rendered on the server for four lane-count ranges
- **THEN** the CSS is at most 300 bytes per item and range

### Requirement: No work while drift rests
While drift rests (during the idle delay, while a hover, focus or pointer holds it, or while it is paused) and nothing scrolls, the flow SHALL run no per-frame work and SHALL write nothing to the DOM.

#### Scenario: Hover holds drift
- **WHEN** a mouse hovers over a drifting flow and drift stops
- **THEN** no DOM attribute or element changes until drift moves again

#### Scenario: Idle delay after input
- **WHEN** the user scrolls with the wheel and the idle delay runs
- **THEN** no DOM attribute or element changes until the delay has passed

### Requirement: No forced style or layout work in drift frames
A drift frame SHALL cause at most the browser's own style recalculation, and layout only when cells mount, also with impression tracking and page scrolling.

#### Scenario: Impressions and page scrolling
- **WHEN** a flow with impression tracking drifts, with its own scroller and with page scrolling
- **THEN** a trace shows about one style recalculation per frame and layout in fewer than a quarter of frames
