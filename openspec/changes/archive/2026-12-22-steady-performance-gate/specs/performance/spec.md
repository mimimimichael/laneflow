## MODIFIED Requirements

### Requirement: Smooth motion
Drift and user scrolling SHALL render at the display's refresh rate without long tasks (tasks over 50ms of CPU time) on the main thread. A frame SHALL count as dropped when it takes more than 1.5 times the measured frame interval and the main thread was at work for at least half a frame interval in it, so the requirement holds alike at 50, 60, 120 and 144 Hz and a pause of the machine is not held against laneflow.

#### Scenario: Five drifting lanes
- **GIVEN** 5 lanes drifting with 10,000 loaded items under reference conditions
- **WHEN** drift runs for 30 seconds
- **THEN** no frame is dropped and no long task is recorded

### Requirement: Appending items
Appending 1,000 items SHALL take less than 8ms of layout work and SHALL NOT drop a frame during drift or scroll.

#### Scenario: Next page arrives while drifting
- **GIVEN** a drifting flow
- **WHEN** 1,000 items are appended
- **THEN** layout work is under 8ms and no frame is dropped

### Requirement: Flat memory over time
A looping, drifting flow SHALL NOT grow its memory use, its number of DOM nodes or its number of event listeners over time.

#### Scenario: Soak test
- **GIVEN** a looping flow drifting at 60 px/s
- **WHEN** it runs for an accelerated equivalent of 7 days
- **THEN** heap size after garbage collection does not grow beyond normal fluctuation, the median number of DOM nodes at the end varies from the one at the start only with the cells in view, and event listeners do not grow

## ADDED Requirements

### Requirement: Reproducible verdicts
The performance suite SHALL fail the build for a dropped frame or a long task only when it reproduces. When a round of a motion scenario has one, the scenario SHALL be measured again until three rounds agree, and the budget SHALL apply to the median round. The dropped frames of every round and the machine's pauses SHALL be reported with the results. Pauses SHALL stay under 1% of frames. Append times and per-frame growth over their limit SHALL be measured longer, with every sample counted.

#### Scenario: One-off hiccup
- **WHEN** a frame is dropped in one round and in none of the next three
- **THEN** the build passes and the results show the dropped frame

#### Scenario: Repeated drops
- **WHEN** frames are dropped in three rounds
- **THEN** the build fails
