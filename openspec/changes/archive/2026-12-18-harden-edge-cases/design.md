# Design

## Context

Both placement engines assume that slot `s` shows item `s mod n`, and the runtime relies on it for focus, scroll restore and `scrollTo`. Cells are positioned with `transform: translate(x, y)` and sized with the exact lane size and item size from the layout.

## Decisions

### D1: Skip missing entries in one wrapper

`createLayout` wraps the engine in `withHoles`. When the items contain `null` or `undefined`, the engine receives only the present items, so its slot arithmetic, looping and incremental placement stay unchanged; the wrapper keeps the caller's index of each present item. It passes that index to `getKey`, `getAspectRatio` and `getExtra` (wrapped once per caller function, so their identity, which the engines compare to detect sizing changes, only changes when the caller's does) and writes it into `rect.index`. Without missing entries the wrapper adds one scan per `setItems` and nothing else.

Skipping, not filtering: a filtered array would shift `index` in `render`, `getLabel`, impressions and `scrollTo({ index })`, which breaks analytics and lookups into the caller's own data. Rendering an empty placeholder was rejected too: it would leave a gap in a lane for something that is not there.

The runtime maps an index to its slot through an internal `POSITION` lookup (binary search over the kept indices) where it went from index to slot: `scrollTo`, scroll restore after an update and focus recovery. `aria-posinset` and `aria-setsize` count present items, so they stay consistent.

### D2: Snap edges, not sizes

The runtime snaps the start and the end of each cell to `devicePixelRatio` and sizes the cell to what lies between, as browsers do for boxes in CSS layout. Neighbouring cells keep the configured gap within one device pixel, and no rounding error accumulates because each edge is rounded from its exact position. The layout's rects, the server CSS and `CellInfo.width`/`height` keep exact values, so consumer code that sizes images from them is unaffected. Snapping is a property of painting, not of the layout.

While drift moves the lanes, only the cross axis is snapped: snapping a moving position would make slow motion step, and blur is not visible on moving content. Pausing re-renders, so the resting position is sharp.

A warning instead of snapping was rejected: almost every container width gives fractional lanes, so it would fire for ordinary layouts and the only remedy would be to pick other widths.

### D3: Warn once about lanes under a pixel

The wrapper checks the lane size whenever the cross size or the options change and the container has a size (0 means not laid out yet). It warns once per layout, so resizing a window through the narrow range does not repeat it.
