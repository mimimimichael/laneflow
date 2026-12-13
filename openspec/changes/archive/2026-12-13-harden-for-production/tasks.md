# Tasks

## 1. Hardening

- [x] 1.1 Repetitions hidden with aria-hidden and tabindex, not inert; reapplied after render; focus prefers the focused copy (H1)
- [x] 1.2 Drift holds expire after `maxHold`; pointer movement and keys refresh them (H2)
- [x] 1.3 Replacing items keeps the first visible item by key, or starts over (H3)
- [x] 1.4 `onEndReached({ signal })`, aborted on replace, exhausted and destroy; stale completions ignored (H4)
- [x] 1.5 `getAnchor()` and `initialAnchor`, also in the React binding (H5)
- [x] 1.6 Server cells carry their key; takeover calls `render` with `hydrating`, replaces mismatches with a warning (H6)
- [x] 1.7 Development warning for a loop that cannot start (H7)
- [x] 1.8 Browser tests for every new scenario; traceability map updated
- [x] 1.9 Docs: runtime, drift, looping, server rendering, React and landing pages; stale text removed; changeset
