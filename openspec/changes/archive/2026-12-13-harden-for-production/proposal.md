# Proposal

## Why

A practicality review of the v1 foundation specs (five perspectives: storefront, signage, accessibility, performance, newcomer) found six gaps that block real use, plus stale docs. Storefronts lose the scroll position on back navigation and cannot filter or sort; unattended signage freezes when a mouse cursor rests on the screen; looping repetitions cannot be clicked; server-rendered cells never get their listeners; and `loop` silently does nothing without `exhausted`. This change is the first of three hardening blocks agreed with the maintainer: hardening, then honest performance measurement, then accessibility.

## What Changes

- Loop repetitions stay hidden from assistive technology and out of the tab order, but can be clicked and tapped.
- Hover, focus and pointer holds on drift expire after a configurable time without activity (`drift.maxHold`, default 30 seconds; `0` turns holds off).
- Replacing items (filter, sort, CMS edits, deletes) is specified: the first visible item stays in place if it still exists, otherwise the flow starts over at the first item. `onEndReached` receives an `AbortSignal` that aborts when the items are replaced or the flow is destroyed; results of an older request never change the flow's loading state.
- Scroll restore: `getAnchor()` returns the first visible item's key and offset; an `initialAnchor` option restores it on creation. The React binding exposes both.
- Server-rendered cells are passed to `render` once on takeover, with `info.hydrating` set, so listeners can attach without replacing the markup. Cells whose key does not match the client data are replaced and reported with a development warning.
- A development warning when `loop` is enabled but can never start (not exhausted and no `onEndReached`).
- Stale docs fixed (landing page, looping page), and the Concepts page explains when looping starts.

## Capabilities

### New Capabilities

- `scroll-restore`: saving and restoring the reading position.

### Modified Capabilities

- `accessibility`: repetitions are hidden but clickable.
- `drift`: holds expire.
- `infinite-loading`: replacing items, abort signal, empty feed busy state.
- `server-rendering`: takeover calls `render` and checks keys.
- `looping`: warning when looping cannot start.

## Impact

- `laneflow` runtime (`flow.ts`, `drift.ts`), `laneflow/server`, `laneflow-react`.
- New public API: `drift.maxHold`, `getAnchor()`, `initialAnchor`, `CellInfo.hydrating`, `onEndReached({ signal })`. All additions; no breaking change.
- Docs: runtime, drift, looping, server rendering, React and landing pages.

## Out of scope

- Server rendering that starts at a later page (`initialAnchor` applies on the client).
- Keyboard contract changes for loops (accessibility block).
- Performance measurement changes (performance block).
