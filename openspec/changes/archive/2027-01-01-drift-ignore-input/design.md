# Design

## Context

Drift pauses on user input in two places: `drift.interact` stops it for the idle delay, and `drift.hold` holds it while hover, focus or a pressed pointer shows activity. The runtime calls both from its event listeners, and also calls `drift.interact` from `scrollTo`. There is no switch to turn this off, and the closest workaround (`maxHold: 0`, `idle: 0`, `easing: 1`) still restarts a 1 ms ease-in on every event and removes the ease-in for programmatic resumes.

## Decisions

### D1: `drift.ignoreInput`, a boolean, default `false`

The option lives in `DriftOptions`, beside `idle` and `maxHold`. `true` means user input neither pauses nor holds drift. It is deliberately separate from `pauseControl`: ignoring input does not remove the WCAG 2.2.2 pause mechanism. `createPauseButton` and `pause()` / `resume()` keep working because they are programmatic, and `pauseControl: 'none'` remains the declaration for unattended screens.

Items and scrolling stay interactive; only drift's reaction to input changes. `interactive` would be a misleading name because items remain clickable and the flow remains scrollable.

### D2: Gate in the runtime, clear holds in `drift`

Drift is only driven by the runtime, so the runtime's `interact` and `hold` wrappers return before touching drift when `ignoreInput` is true: otherwise every pointer move would renew the compositor animations and wake the frame loop for a drift state that did not change. `interact` still catches up the drift offsets first, so `scrollTo` computes positions from where the lanes are now.

When `configure` sees `ignoreInput: true`, it clears the holds and pulls `restUntil` back to the last frame time, so a hold or idle delay that was active ends at once and drift eases in from the current offsets. Programmatic pause is untouched. Turning `ignoreInput` off simply restores the usual input handling.

### D3: Programmatic scrolling is not user input

`scrollTo` pauses drift today through the same interaction path. With `ignoreInput: true` it no longer does, because the scroll was requested by the app, not the user. Native scrolling by the user also leaves drift running, as the option promises.

### D4: Out of scope

The `maxHold` and `idle` options keep their meanings. The marquee demo keeps its pause button and input behavior; it shows the interactive default. The Svelte documentation track joined `main` while this change was open; its guide gets the same lines as the other four.
