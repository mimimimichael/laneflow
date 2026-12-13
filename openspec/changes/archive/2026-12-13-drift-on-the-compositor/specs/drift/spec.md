# Spec Delta

## ADDED Requirements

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
