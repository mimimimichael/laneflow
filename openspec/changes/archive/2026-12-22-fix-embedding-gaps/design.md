# Design

## Decisions

### D1: Mirror x at the edge of the runtime

The layout stays direction-free: `x` counts from the side where the text starts. Only the places that touch the DOM know the sign: `scrollLeft`, the cells' `translate`, smooth scrolling and the wheel. Cells are anchored with `inset-inline-start: 0`. Forcing `direction: ltr` on the scroller was rejected: the lanes would show, but start at the wrong side.

Vertical lanes are mirrored too, because the same rule covers both and CSS grid does it as well.

The runtime reads the computed `direction` when it binds to its scroller, so a changed `dir` needs a new flow. The server CSS uses `:dir(rtl)`, which follows the `dir` attribute, not the CSS `direction` property; pages set `dir` anyway, for the same reason HTML recommends it.

### D2: A flow without a box is parked, not laid out for zero pixels

When the cross size becomes 0, the runtime keeps the last sizes and answers reads of the scroll position from a stored value. Updates while hidden work against that virtual view. Drift and impressions stop like in a hidden tab, through the same code path. When the box returns, the position is written back if the browser forgot it. With page scrolling the position belongs to the page, so it is not written.

### D3: Bindings forward presence, not only identity

Accessors and callbacks keep one stable wrapper, but the runtime gets it only while the prop is set. A unit test compares both bindings with the option catalog, so a new option cannot be forgotten.

### D4: Look for the active element in the flow's own tree

`getRootNode().activeElement` works in documents and shadow trees. Leaving the feed searches the tab stops of the own tree first, then those around each shadow host.

### D5: Duplicate keys are checked when a cell mounts

Comparing with the cells in reach costs nothing while nothing mounts and needs no index of all keys. Duplicates that are far apart are not reported.

### D6: Generated ids in the bindings

React's and Vue's `useId` give ids that match between server and client. Plain `renderToHtml` keeps `'lf'` as its default, because it has no component tree to derive an id from.

### D7: Two update intervals of drift in reserve

The compositor engine keeps what the fastest lane covers in two intervals mounted, and the update runs in its timer instead of waiting for a frame. That bridges a main thread that is busy for one interval, 500 ms, or 250 ms with impression tracking. At the default speed this is 15 pixels more than before.
