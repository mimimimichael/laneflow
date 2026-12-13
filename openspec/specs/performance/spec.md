# performance Specification

## Purpose

Defines measurable performance budgets for laneflow and the reference conditions under which they are verified, so performance is a tested contract rather than a goal.

## Requirements

### Requirement: Reference conditions
All performance budgets SHALL be verified in Chromium on a reference machine of fixed speed, approximating a budget Android phone or a Raspberry Pi 5 class signage player. The speed SHALL be fixed by calibration: each run times a fixed benchmark without throttling and throttles the CPU so that the benchmark takes a fixed target time, whatever CPU the machine has.

#### Scenario: Automated measurement
- **WHEN** the performance suite runs in continuous integration
- **THEN** it calibrates CPU throttling to the target, runs in Chromium and fails the build if any budget is exceeded

#### Scenario: Different runner hardware
- **WHEN** the suite runs on a faster or slower CI machine
- **THEN** the throttling rate changes so that the calibration benchmark takes the same time, and the rate is reported with the results

### Requirement: Smooth motion
Drift and user scrolling SHALL render at the display's refresh rate without long tasks (tasks over 50ms) on the main thread.

#### Scenario: Five drifting lanes
- **GIVEN** 5 lanes drifting with 10,000 loaded items under reference conditions
- **WHEN** drift runs for 30 seconds
- **THEN** no frame is dropped and no long task is recorded

### Requirement: Per-frame cost independent of item count
The main-thread work per frame during drift and scroll SHALL NOT grow with the total number of items.

#### Scenario: 1,000 versus 100,000 items
- **WHEN** the same drift scenario runs with 1,000 and with 100,000 items, in alternating order after a warm-up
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
Every continuous integration run SHALL report the minified and gzipped size of each package. The build SHALL fail only above a generous ceiling: 12 kB for the core and runtime together, 3 kB for each framework binding. Packages SHALL have no runtime dependencies.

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
A looping, drifting flow SHALL NOT grow its memory use over time.

#### Scenario: Soak test
- **GIVEN** a looping flow drifting at 60 px/s
- **WHEN** it runs for an accelerated equivalent of 7 days
- **THEN** heap size after garbage collection does not grow beyond normal fluctuation
