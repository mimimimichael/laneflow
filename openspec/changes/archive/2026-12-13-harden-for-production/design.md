# Design

## Context

The archived `define-v1-foundation` change (D1–D21) built the runtime. A five-perspective practicality review (December 2026) ranked six P0 findings. The maintainer approved fixing them first, followed by separate changes for performance measurement and accessibility.

## Goals / Non-Goals

**Goals:** make laneflow safe for a storefront category page and a supervised signage pilot; additive API only.

**Non-Goals:** keyboard contract for loops, pause control requirements, and measurement changes (later blocks); server rendering from a later page.

## Decisions

### H1: Repetitions are hidden, not inert

`inert` also removes pointer hit testing, so repetitions could not be clicked. Repetitions now get `aria-hidden="true"`, the cell gets `tabindex="-1"`, and every tabbable element inside gets `tabindex="-1"` while the cell is a repetition. The original value is kept in `data-laneflow-tabindex` and restored when the cell becomes the exposed copy. The runtime reapplies this after each `render` call, because rendering can add elements. When focus enters a repetition (a click on a link focuses it), that cell is preferred and the other copy is hidden instead, the same rule that already applies to focused cells, so focus is never inside `aria-hidden` content.

Alternatives: exposing every copy (duplicates for screen reader users, and Tab would cycle through endless copies, a keyboard trap); forwarding clicks from `inert` copies (breaks the click target for touch and for framework handlers).

### H2: Holds expire after `maxHold`

Hover, focus and pointer holds record the time of their last activity. Mouse movement over the flow refreshes the hover hold; key presses refresh all holds. A hold older than `drift.maxHold` (default 30000 ms) ends; the idle delay then runs as usual. `0` disables holds; `Infinity` restores the old behavior. The hold ends only for drift: a stale hover is not re-armed until the pointer leaves and enters again or moves.

30 seconds is long enough for reading a product tile and short enough that a parked cursor on a kiosk does not leave a static wall.

### H3: Replacing items keeps the first visible item by key

Before new items are applied, the runtime records the first visible item (the same anchor as relayout) and its offset. Afterward, if the item at the same index still has that key, nothing else is needed; otherwise the runtime looks the key up once (linear, only on replacement) and scrolls so the item has the same offset. If the key is gone, the flow scrolls to the start. Apps that want "always start over after a filter" call `scrollTo({ index: 0 })` after updating; the docs show this.

While looping, the anchor keeps its cycle offset relative to the view: the new slot is the new index in the cycle nearest the view, so no repetitions are placed in between.

### H4: `onEndReached({ signal })`

Each request gets a fresh `AbortController`. It aborts when the items are replaced (a change that is not an append, detected from the anchor check and the length), when `exhausted` is set, and on destroy. Completion of an aborted request is ignored for the loading state. Passing an argument to a callback that took none is backward compatible.

### H5: `getAnchor()` and `initialAnchor`

`getAnchor()` returns `{ key, offset }` of the first visible item, or `undefined` when nothing is visible. `initialAnchor` is applied in the first render, before the first paint, with the same lookup as H3. In a looping flow the item is placed in the cycle that contains the current origin, so a restart after a long run does not place millions of slots. The React binding exposes `getAnchor()` on its handle and an `initialAnchor` prop that is read on mount only.

### H6: Server takeover calls `render` with `hydrating: true`

`CellInfo` gains `hydrating`, true only for the first call on an adopted server element. Vanilla apps attach listeners there and leave the markup; the React binding is unaffected because React replaces its server markup with portals. Server cells carry `data-laneflow-key`; on mismatch with the client key the element is dropped and a fresh cell is rendered, with an `onWarning` code `hydration-mismatch`.

### H7: Warning for a loop that cannot start

`loop: true` with `exhausted` not set and no `onEndReached` warns once (`loop-not-exhausted`) in development. Treating "no `onEndReached`" as exhausted was considered, but it would make a later `onEndReached` change the meaning of `loop`; an explicit flag stays clearer.

## Risks / Trade-offs

- Rewriting `tabindex` inside app content can fight a framework that also controls `tabindex`. The original value is restored, and frameworks rarely set it on links; documented.
- Looking up the anchor key is linear in the item count, once per replacement only.
- `maxHold` changes behavior for existing users (holds used to last forever). The library is pre-1.0; it is listed in the changeset.
