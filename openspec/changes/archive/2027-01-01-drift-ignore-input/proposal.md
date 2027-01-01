# Proposal

## Why

Drift treats any interaction with the flow as a reason to stop: pointer down, touch, hover, focus, wheel, keys and scrolling pause it for the idle delay, and hover, focus and a pressed pointer hold it while active. That is right for feeds people browse, but wrong for decorative motion such as a logo marquee, where hovering or clicking a logo should leave the animation running.

Existing options do not cover it. `pauseControl: 'none'` only silences the development warning about a missing pause control. `maxHold: 0` turns off lasting holds, but input still pauses drift for `idle` milliseconds and restarts the ease-in.

## What Changes

- New `drift.ignoreInput` boolean option, default `false`. When `true`, user input inside the flow neither pauses nor holds drift: hovering, focusing, pressing, touching, wheeling, key presses and scrolling leave the motion running.
- Items stay clickable, scrolling still works, and programmatic `pause()` / `resume()` still apply. `pauseControl` keeps its meaning and a pause button still works.
- Turning `ignoreInput` on while a hold or idle delay is active resumes drift at once, easing in from where the lanes are.

## Capabilities

### Modified Capabilities

- `drift`: user input pauses drift unless `ignoreInput` is true; programmatic pause applies either way.

## Impact

- `packages/core/src/drift/drift.ts`, `packages/core/src/runtime/flow.ts`, unit and browser tests, the traceability map.
- `docs/src/data/options.ts`, `docs/src/content/docs/drift.mdx` and the five framework guides (`js`, `react`, `vue`, `svelte`, `web-component`).
- A minor changeset for the packages. No breaking change.
