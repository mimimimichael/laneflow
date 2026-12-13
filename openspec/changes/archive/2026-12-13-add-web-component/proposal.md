# Proposal

## Why

The maintainer chose the bindings after v1 in this order: Web Component, Vue, Svelte. A custom element works in every framework and in plain HTML, so it covers pages without React, CMS templates and signage players that load one script. It also becomes the base for the Vue and Svelte bindings to measure against.

## What Changes

- New entry point `laneflow/element` with `LaneFlowElement` and `defineLaneFlow(name = 'lane-flow')`. Importing it registers nothing; `defineLaneFlow` does, once.
- Every runtime option is a property of the same name. Scalar options are also attributes (`direction`, `placement`, `lanes`, `gap`, `padding`, `loop`, `exhausted`, `drift`, `label`, `overscan`, `scroller`, `wheel`, `end-threshold`, `announce`). The flow starts once it is connected and has `items`, `getKey`, `getAspectRatio` and `render`; later changes are batched into one `update` per microtask.
- Callbacks are also events: `laneflow-end-reached` (with `signal` and `waitUntil(promise)`), `laneflow-impression`, `laneflow-warning` (cancelable; uncancelled warnings go to the console in development).
- Methods and properties of the runtime handle: `pause`, `resume`, `paused`, `getAnchor`, `inspect`, and `scrollToItem` for the runtime's `scrollTo`, because elements already have a native `scrollTo`. `createPauseButton(element)` works on the element.
- Light DOM, no shadow root: cells are styled by page CSS and stay in the document's accessibility tree.
- Removing the element destroys the flow; connecting it again restores the reading position. Moving it within the page keeps the reading position.
- Server rendering: `renderToHtml` gets `tagName`, so the server output is the element itself and the element takes it over without a shift.
- The runtime accepts a pause button registered for its root element, so `createPauseButton(element)` silences the missing-pause-control warning.

## Capabilities

### Modified Capabilities

- `framework-bindings`: Web Component binding.

## Impact

- `laneflow` package: new export `./element` (own size budget: 3.5 kB gzip for the unminified file, without core), `renderToHtml` option `tagName`, `createPauseButton` accepts any pausable object, pause control lookup by root.
- Docs: new "Web Component" page with a live demo; vanilla example unchanged.
