# Proposal

## Why

Comparing laneflow with the test suite of Pinterest's Gestalt Masonry turned up three cases where laneflow does worse:

- A `null` or `undefined` entry in the items crashes the flow inside the caller's own `getKey`. Masonry skips such entries.
- Lanes rarely have whole-pixel sizes (1000px across three lanes is 322.67px each), and cells were positioned with fractional `translate` values. Unlike CSS layout, transforms are not snapped to device pixels: in Chromium a 1px border at `translate(338.67px)` paints as two grey device pixels. Masonry rounds.
- A container too narrow for its lane count, gap and padding gives lanes of 0px without any hint.

## What Changes

- Missing entries (`null`, `undefined`) are skipped: they take no slot, no space and no gap, callbacks never see them, and `index` everywhere still refers to the position in the caller's array. A development warning (`invalid-item`) names the first one.
- The runtime puts the start and end of every cell on the device pixel grid, as CSS layout does for boxes. The layout, the server CSS and the sizes passed to `render` keep their exact values. While drift moves the lanes, the main axis stays fractional for smooth motion.
- A development warning (`lanes-too-narrow`) when lanes would be under 1px across, with what to change.

## Capabilities

### Modified Capabilities

- `item-sizing`: missing items; crisp item edges.
- `lane-layout`: lanes too narrow.

## Impact

- `packages/core/src/layout/holes.ts` (new wrapper around both placement engines), `layout.ts`, `strips.ts`, `server/server.ts`, `runtime/flow.ts`, warning codes in `types.ts` and `docs/src/data/options.ts`, the four framework guides. No API change beyond two warning codes. A patch changeset.
