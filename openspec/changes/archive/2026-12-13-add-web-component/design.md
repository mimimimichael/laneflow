# Design

## Context

First binding after v1, per D18. The React binding already shows the shape: stable accessors, value comparison for object options, no restart on prop identity changes, framework-owned server markup. A custom element owns nothing but its own subtree, so it can let the runtime take over server markup directly (`hydrate` stays on).

## Decisions

### W1: A subpath of `laneflow`, not a separate package

The element has no dependency besides the runtime. A subpath (`laneflow/element`) means one install and one version, and cannot drift out of sync with the runtime. It has its own size budget and is not part of the core budget. Alternative: `laneflow-element` package like `laneflow-react`; rejected because it adds a package without adding a dependency boundary.

### W2: Explicit registration

`defineLaneFlow(name)` registers the element and returns the class; it is idempotent for the same name. Importing the module has no side effects, so bundlers can drop it and apps choose the tag name (scoped registries, two versions on one page). The default name is `lane-flow`, typed in `HTMLElementTagNameMap`.

### W3: Properties for everything, attributes for scalars

Every `LaneFlowOptions` key is a property with the same name, so code moves between `createLaneFlow` and the element unchanged. Attributes cover options that are strings, numbers or booleans, so plain HTML can configure a flow; object options (`lanes` with sizes, `drift` with options, `impressions`, `announce` texts, `initialAnchor`) are properties only. A property and its attribute write the same option; the last write wins. Properties set before the element is upgraded are picked up (the usual upgrade pattern). Object options are compared by value, like in React, so inline objects do not cause updates.

### W4: Start, batch, restart

The flow starts when the element is connected and `items`, `getKey`, `getAspectRatio` and `render` are set. Later changes collect in one patch and reach the runtime in one `update` per microtask. Accessors and callbacks are wrapped once, so new identities never restart the flow. Disconnecting saves the anchor and destroys the flow; connecting creates it again with that anchor unless `initialAnchor` was set. A move (disconnect and connect in one task) therefore keeps the reading position.

### W5: Callbacks and events

Each callback option also has an event, so declarative frameworks can listen instead of passing functions: `laneflow-end-reached` with `{ signal, waitUntil(promise) }` (a rejected promise allows the next request, as a rejected return value does), `laneflow-impression` with the impression, `laneflow-warning` with the warning (cancelable). The property callback runs first; events always fire. A warning that no callback handles and no listener cancels goes to the console in development, as in the runtime.

### W6: Light DOM

No shadow root. Cells are children of the element, so page CSS styles them, `:focus-visible` and find-in-page work, and the feed is part of the document's accessibility tree without slot plumbing. A zero-specificity rule `:where(lane-flow){display:block}` (adopted once per document by `defineLaneFlow`, and emitted by `renderToHtml`) makes the element a block without overriding page CSS.

### W7: Pause button

`createPauseButton` accepts anything with `pause`, `resume` and `paused`. The runtime looks for a registered pause button by its handle and by its root element, so a button made for the element counts as the flow's pause control and survives a restart.

### W8: Server rendering

`renderToHtml(items, { tagName: 'lane-flow' }, renderItem)` renders the root as the element. When the element starts, the runtime takes over the server cells as with any root. `render` receives `info.hydrating` for those cells, as in plain JavaScript.

### W9: `scrollToItem`

Elements have a native `scrollTo(x, y)`. Overriding it would break code that scrolls the element directly, so the runtime's `scrollTo` is `scrollToItem` on the element. The other handle members keep their names.
