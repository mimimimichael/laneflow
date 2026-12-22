# performance Specification

## Purpose

Defines measurable performance budgets for laneflow and the reference conditions under which they are verified, so performance is a tested contract rather than a goal.

## Requirements

### Requirement: Reference conditions
All performance budgets SHALL be verified in headless Chromium at a fixed main-thread speed, as a regression gate. The speed SHALL be fixed by calibration: each run times a fixed benchmark without throttling and throttles the CPU so that the benchmark takes a fixed target time, whatever CPU the machine has. GPU, rasterization and display behavior are outside the reference.

#### Scenario: Automated measurement
- **WHEN** the performance suite runs in continuous integration
- **THEN** it calibrates CPU throttling to the target, runs in Chromium and fails the build if any budget is exceeded

#### Scenario: Different runner hardware
- **WHEN** the suite runs on a faster or slower CI machine
- **THEN** the throttling rate changes so that the calibration benchmark takes the same time, and the rate is reported with the results

### Requirement: Smooth motion
Drift and user scrolling SHALL render at the display's refresh rate without long tasks (tasks over 50ms of CPU time) on the main thread. A frame SHALL count as dropped when it takes more than 1.5 times the measured frame interval and the main thread was at work for at least half a frame interval in it, so the requirement holds alike at 50, 60, 120 and 144 Hz and a pause of the machine is not held against laneflow.

#### Scenario: Five drifting lanes
- **GIVEN** 5 lanes drifting with 10,000 loaded items under reference conditions
- **WHEN** drift runs for 30 seconds
- **THEN** no frame is dropped and no long task is recorded

### Requirement: Per-frame cost independent of item count
The main-thread work per frame during drift and scroll SHALL NOT grow with the total number of items. It is measured with the frame engine, which does this work every frame; the compositor engine does it only at each update and is covered by the main-thread time requirement.

#### Scenario: 1,000 versus 100,000 items
- **WHEN** the same drift scenario runs with the frame engine with 1,000 and with 100,000 items, in alternating order after a warm-up
- **THEN** the median per-frame scripting time with 100,000 items is reported on every run, the target is less than 10% above the median with 1,000 items, and the build fails at 25% or more (see D20)

#### Scenario: Placements
- **WHEN** the performance suite runs
- **THEN** every scenario runs with the balanced placement (lanes drifting together) and with the round-robin placement (lanes drifting at different speeds)

### Requirement: Absolute per-frame cost
The main-thread script time per frame during drift SHALL stay under 2ms under reference conditions, a small share of the 16.7ms frame at 60 Hz.

#### Scenario: Script time per frame
- **WHEN** 5 lanes drift with 1,000 or with 100,000 items under reference conditions
- **THEN** the median script time per frame is under 2ms

### Requirement: Initial layout time
Computing and rendering the first screen SHALL take less than 4ms of layout work under reference conditions, independent of the total number of items.

#### Scenario: First screen of a 100,000 item flow
- **WHEN** a flow with 100,000 items mounts
- **THEN** the layout work for the first screen is under 4ms, with either placement, and only the items in reach of the first screen are measured

### Requirement: Appending items
Appending 1,000 items SHALL take less than 8ms of layout work and SHALL NOT drop a frame during drift or scroll.

#### Scenario: Next page arrives while drifting
- **GIVEN** a drifting flow
- **WHEN** 1,000 items are appended
- **THEN** layout work is under 8ms and no frame is dropped

### Requirement: Bundle size
Every continuous integration run SHALL report the minified and gzipped size of each package. The build SHALL fail only above a generous ceiling: 15 kB for the core and runtime together, 3 kB for each framework binding. Packages SHALL have no runtime dependencies.

#### Scenario: Size report
- **WHEN** the packages are built in continuous integration
- **THEN** the run shows the size of each package

#### Scenario: Outlier
- **WHEN** a change pushes a package above its ceiling, or declares a runtime dependency
- **THEN** the build fails

### Requirement: Optional features as separate entry points
Features that most users do not need, such as the debug overlay, SHALL ship as separate entry points that are not part of the core bundle.

#### Scenario: Flow without the debug overlay
- **WHEN** an application imports only the main entry point
- **THEN** its bundle contains no debug overlay code

### Requirement: Flat memory over time
A looping, drifting flow SHALL NOT grow its memory use, its number of DOM nodes or its number of event listeners over time.

#### Scenario: Soak test
- **GIVEN** a looping flow drifting at 60 px/s
- **WHEN** it runs for an accelerated equivalent of 7 days
- **THEN** heap size after garbage collection does not grow beyond normal fluctuation, the median number of DOM nodes at the end varies from the one at the start only with the cells in view, and event listeners do not grow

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

### Requirement: Main-thread time while drifting
With the compositor engine, steady drift SHALL leave the main thread idle between updates: at the reference conditions, main-thread time per second of drift SHALL stay under half of what the frame engine needs for the same flow.

#### Scenario: Engines compared
- **GIVEN** five looping lanes of image tiles drifting at the reference conditions
- **WHEN** main-thread time is traced for five seconds with each engine
- **THEN** the compositor engine needs less than half the main-thread time of the frame engine

### Requirement: Reproducible verdicts
The performance suite SHALL fail the build for a dropped frame or a long task only when it reproduces. When a round of a motion scenario has one, the scenario SHALL be measured again until three rounds agree, and the budget SHALL apply to the median round. The dropped frames of every round and the machine's pauses SHALL be reported with the results. Pauses SHALL stay under 1% of frames. Append times and per-frame growth over their limit SHALL be measured longer, with every sample counted.

#### Scenario: One-off hiccup
- **WHEN** a frame is dropped in one round and in none of the next three
- **THEN** the build passes and the results show the dropped frame

#### Scenario: Repeated drops
- **WHEN** frames are dropped in three rounds
- **THEN** the build fails
