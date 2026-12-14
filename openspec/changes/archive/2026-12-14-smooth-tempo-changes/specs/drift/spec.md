# Spec Delta

## ADDED Requirements

### Requirement: Speed changes during drift
Changing the drift speed, the lane factors or the easing while lanes drift SHALL continue the motion from where each lane is, at the new speed, in every engine, without a jump.

#### Scenario: Faster tempo while drifting
- **WHEN** lanes have drifted at 100 px/s for 10 seconds and the speed changes to 200 px/s
- **THEN** every lane stays where it is at the moment of the change and moves on at 200 px/s

#### Scenario: Change during the ease-in
- **WHEN** the speed changes while drift is still easing in after a rest
- **THEN** the lanes keep their position and finish easing in towards the new speed

### Requirement: Tempo helper
`laneflow` SHALL export `bpmToSpeed(bpm, distancePerBeat)`, which returns the drift speed in pixels per second that covers `distancePerBeat` pixels per beat at `bpm` beats per minute.

#### Scenario: Converting a tempo
- **WHEN** `bpmToSpeed(120, 300)` is called
- **THEN** it returns `600`

#### Scenario: Invalid tempo
- **WHEN** `bpm` or `distancePerBeat` is negative, `NaN` or infinite
- **THEN** it returns `0`
