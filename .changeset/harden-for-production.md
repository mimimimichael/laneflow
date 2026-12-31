---
'@laneflow/core': minor
'@laneflow/react': minor
---

Production hardening:

- Loop repetitions can be clicked and tapped; they stay hidden from assistive technology and the tab order with `aria-hidden` and `tabindex="-1"` instead of `inert`.
- Drift holds from hover, focus and a pressed pointer end after `drift.maxHold` ms without activity (default 30000). Previously they lasted forever; set `maxHold: Infinity` for the old behavior.
- Replacing items keeps the first visible item in place, or starts at the first item if it is gone.
- `onEndReached` receives `{ signal }`, aborted when the items are replaced, the source is exhausted or the flow is destroyed.
- `getAnchor()` and `initialAnchor` save and restore the reading position; the React handle and props expose both.
- Server items carry `data-laneflow-key`; the runtime passes them to `render` once with `info.hydrating`, and renders mismatching items again with a `hydration-mismatch` warning.
- Development warning `loop-not-exhausted` when looping can never start.
