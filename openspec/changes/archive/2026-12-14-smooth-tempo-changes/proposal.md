# Proposal

## Why

Michi asked whether drift can follow the tempo of music. Matching the tempo is a unit conversion: pixels per beat times beats per minute. Two things stand in the way today. Changing `drift.speed` while the compositor engine runs makes every lane jump, because the new speed is applied to the whole motion since the last rest (after 10 seconds at 100 px/s, switching to 200 px/s jumps 1,000 px). And every app has to write the conversion itself.

## What Changes

- A speed change while drift runs continues from where each lane is, at the new speed, in both engines. The same holds for changed lane factors and easing.
- `bpmToSpeed(bpm, distancePerBeat)` in `laneflow` converts a tempo to a drift speed in pixels per second. Invalid input returns `0`.
- The docs get a recipe for drift that follows music, in the drift page and in the drift section of every framework guide.

Not in scope: locking drift to the beat phase, and moving one item per beat. Both were discussed and set aside (design D1).

## Capabilities

### Modified Capabilities

- `drift`: speed changes during drift; tempo helper.

## Impact

`packages/core/src/drift/drift.ts`, `packages/core/src/runtime/flow.ts`, a new export in `laneflow`, docs and snippets. No change for apps that never change the speed while drifting. Core size grows by a few bytes.
