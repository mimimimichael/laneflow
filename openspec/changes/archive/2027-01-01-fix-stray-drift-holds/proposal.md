# Proposal

## Why

Clicking anywhere on the page stops drift in every flow on it, most visibly in the "Logo marquee" demo, whose idle delay is one second.

The runtime listens for `pointerup` on `window` so that a press that started on the flow ends its hold even when the pointer is released elsewhere. Every release, however, is passed to `drift.hold('pointer', false)`, and `hold` always calls `settle`, which restarts the idle delay even when the pointer never went down on the flow. Ending any hold that was never active (a stray `pointerleave` or `focusout`) restarts the idle delay the same way.

## What Changes

- A pointer release only affects drift when the pointer went down on the flow.
- Ending a hold that is not active changes nothing and does not restart the idle delay.
- Releasing an active hold still starts the idle delay, as before.

## Capabilities

### Modified Capabilities

- `drift`: a release or hold end that is not an interaction with the flow leaves drift alone.

## Impact

- `packages/core/src/drift/drift.ts` and `packages/core/src/runtime/flow.ts`, unit and browser tests, the traceability map, a patch changeset. No API change.
