# Proposal

## Why

The review before 1.0 found cases where laneflow breaks because of where it is embedded, none of them specified or tested:

- Horizontal lanes stay empty on right-to-left pages: scroll positions are negative there, and cells were placed from the wrong side.
- A flow that is hidden with `display: none` and shown again, as in tabs, loses its reading position.
- The React and Vue bindings always pass a load handler, so a flow without one can stay busy for good, and the warning about a loop that cannot start never appears. They also ignore `rem` (React) and accessors that are added or removed after the start.
- Inside a shadow tree, the focused item is removed when it scrolls away, and focus is lost.
- Two items with the same key silently share their size, and two React or Vue flows without an `id` share their server CSS.
- Compositor drift shows holes when the main thread is busy for more than a quarter second (fixed together with the build on `main`; specified here).

## What Changes

- Right-to-left pages mirror the x axis: horizontal lanes start at the right and scroll to the left, vertical lanes count from the right, as in CSS grid.
- A flow without a box keeps its position, layout and cells, rests drift and impressions, and continues where it was.
- The bindings pass optional accessors and callbacks only while the app sets them, and pass every runtime option.
- `rem` and `getLabel` take effect when they change on a running flow.
- Focus handling works inside shadow trees.
- A `duplicate-key` development warning. The bindings generate an `id` per flow.

## Capabilities

### Modified Capabilities

- `lane-layout`: right-to-left pages.
- `scroll-restore`: hidden flows.
- `framework-bindings`: optional callbacks, every option, generated ids.
- `accessibility`: shadow trees.
- `item-sizing`: duplicate keys, options changed later.
- `drift`: busy main thread.
- `server-rendering`: right-to-left pages.

## Impact

`packages/core` (runtime, wheel, server CSS, debug overlay), `packages/react`, `packages/vue`, docs. Vertical lanes on right-to-left pages now count from the right instead of the left. One new warning code.
