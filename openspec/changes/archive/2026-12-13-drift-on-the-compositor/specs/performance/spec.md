# Spec Delta

## ADDED Requirements

### Requirement: Main-thread time while drifting
With the compositor engine, steady drift SHALL leave the main thread idle between updates: at the reference conditions, main-thread time per second of drift SHALL stay under half of what the frame engine needs for the same flow.

#### Scenario: Engines compared
- **GIVEN** five looping lanes of image tiles drifting at the reference conditions
- **WHEN** main-thread time is traced for five seconds with each engine
- **THEN** the compositor engine needs less than half the main-thread time of the frame engine

## MODIFIED Requirements

### Requirement: Bundle size
Every continuous integration run SHALL report the minified and gzipped size of each package. The build SHALL fail only above a generous ceiling: 15 kB for the core and runtime together, 3 kB for each framework binding. Packages SHALL have no runtime dependencies.

#### Scenario: Size report
- **WHEN** the packages are built in continuous integration
- **THEN** the run shows the size of each package

#### Scenario: Outlier
- **WHEN** a change pushes a package above its ceiling, or declares a runtime dependency
- **THEN** the build fails

### Requirement: Per-frame cost independent of item count
The main-thread work per frame during drift and scroll SHALL NOT grow with the total number of items. It is measured with the frame engine, which does this work every frame; the compositor engine does it only at each update and is covered by the main-thread time requirement.

#### Scenario: 1,000 versus 100,000 items
- **WHEN** the same drift scenario runs with the frame engine with 1,000 and with 100,000 items, in alternating order after a warm-up
- **THEN** the median per-frame scripting time with 100,000 items is reported on every run, the target is less than 10% above the median with 1,000 items, and the build fails at 25% or more (see D20)

#### Scenario: Placements
- **WHEN** the performance suite runs
- **THEN** every scenario runs with the balanced placement (lanes drifting together) and with the round-robin placement (lanes drifting at different speeds)
