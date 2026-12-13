# Proposal

## Why

The performance block showed that steady drift costs the main thread a frame of work every frame: script, style recalculation and layerization for every cell. A spike moved the drift to the compositor with Web Animations and measured, at about 4× CPU throttling with five lanes of image tiles: 39–67 ms of main-thread time per second instead of 210–340 ms, about 20 main-thread frames in five seconds instead of 300, and the same 60 frames per second on screen. Signage players with weak CPUs gain the most. The maintainer chose to build it as the default engine.

## What Changes

- New default drift engine `'compositor'`: cells get Web Animations that run the motion ahead of time (rest, ease-in, full speed; up to 20 seconds, renewed halfway). The main thread runs a pump every 500 ms (250 ms with impressions) that mounts and releases cells, reports impressions and requests more items.
- Every motion change (input, holds, pause, resume, layout changes, rebase, appended content in non-looping flows) gives the cells new animations from the current offsets. Offsets between pumps are computed from the clock, so input stops the lanes exactly where they are on screen.
- Non-looping flows stop each lane at the end of its content, as before.
- While drift is faster than one viewport per pump, and where Web Animations are missing, the frame engine runs instead. `drift.engine: 'frame'` selects it explicitly.
- A hidden tab resumes drift where it stopped, easing in, as the frame engine does.
- While the compositor drives, the flow keeps what drift reaches before the next pump mounted, in addition to overscan.

## Capabilities

### Modified Capabilities

- `drift`: engines and their equivalence.
- `performance`: main-thread time while drifting; core size ceiling 15 kB.

## Impact

- `laneflow` runtime (`flow.ts`, `drift.ts`). New option `drift.engine`. Behavior is the same in both engines; every drift browser test runs against both.
- Docs: drift and performance pages.
