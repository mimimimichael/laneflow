# @laneflow/react

## 0.1.0

### Minor Changes

- 3a6ff10: Accessibility hardening: a development warning when drift runs without a pause control (`drift.pauseControl` to declare your own or none), a pause button without `aria-pressed` and with a 24 px target, a complete key table (Page keys stay in text fields, Ctrl+Home and Ctrl+End leave the feed, loops pass once from the entry item), focus recovery when the focused item is removed, `scroll-padding` respected on focus, five read-ahead items for screen reader browse mode, `getLabel` for article names (also on the server), an optional `announce` live region, and `getExtra(item, index, { rem })` with a relayout when the root font size changes.
- 87d6e2a: Flows work where they are embedded:
  
  - Right-to-left pages: horizontal lanes start at the right instead of staying empty, and vertical lanes count from the right, also in server-rendered markup.
  - A flow that is hidden with `display: none` and shown again keeps its position; drift and impressions rest meanwhile.
  - Inside a shadow tree, the focused item stays mounted, focus recovers when its item is removed, and Ctrl+Home and Ctrl+End leave the feed.
  - React and Vue: a flow without a load handler is no longer busy, the `loop-not-exhausted` warning appears, `rem` works in React, and accessors can be added or removed later. Each flow gets its own `id` by default.
  - `rem` and `getLabel` apply when they change on a running flow, and a `duplicate-key` warning names two items with the same key.
- e973930: Production hardening:
  
  - Loop repetitions can be clicked and tapped; they stay hidden from assistive technology and the tab order with `aria-hidden` and `tabindex="-1"` instead of `inert`.
  - Drift holds from hover, focus and a pressed pointer end after `drift.maxHold` ms without activity (default 30000). Previously they lasted forever; set `maxHold: Infinity` for the old behavior.
  - Replacing items keeps the first visible item in place, or starts at the first item if it is gone.
  - `onEndReached` receives `{ signal }`, aborted when the items are replaced, the source is exhausted or the flow is destroyed.
  - `getAnchor()` and `initialAnchor` save and restore the reading position; the React handle and props expose both.
  - Server items carry `data-laneflow-key`; the runtime passes them to `render` once with `info.hydrating`, and renders mismatching items again with a `hydration-mismatch` warning.
  - Development warning `loop-not-exhausted` when looping can never start.
- e9eaa39: Add the React binding: `LaneFlow` renders items with a `children` function, works with React 18 and 19 and in StrictMode, renders the first items on the server and takes over without a shift, and exposes `pause`, `resume`, `scrollTo` and `inspect` through `ref`. The runtime gains `hydrate: false` for frameworks that own their server markup, and marks every cell with `data-laneflow-slot` and the content element with `data-laneflow-content`.
- e530477: Drift can follow music: `bpmToSpeed(bpm, distancePerBeat)` turns a tempo into a drift speed. Changing the drift speed while lanes move no longer makes them jump with the compositor engine; they continue from where they are at the new speed.

### Patch Changes

- e20b644: `@laneflow/react` and `@laneflow/vue` re-export the runtime types used in their props (such as `CellInfo`, `DriftOptions`, `FlowAnchor` and `Impression`), and `attachDebugOverlay` accepts anything with `inspect()`: a handle, a React or Vue ref, or the custom element.
- e20b644: Each package now ships its docs as Markdown in `docs/`, with an `AGENTS.md` that points coding agents to them, and a README.
- 00ccc08: Cells render again only when their item, cell info or `children` change, so appending items with a stable `children` function no longer re-renders every visible cell.
- Updated dependencies [3a6ff10]
- Updated dependencies [df8b403]
- Updated dependencies [e20b644]
- Updated dependencies [b94a9b4]
- Updated dependencies [f6c64b8]
- Updated dependencies [6d808b0]
- Updated dependencies [e6f23bf]
- Updated dependencies [e20b644]
- Updated dependencies [f4a2a06]
- Updated dependencies [0827b3e]
- Updated dependencies [d85d0d0]
- Updated dependencies [87d6e2a]
- Updated dependencies [4eaa64d]
- Updated dependencies [e973930]
- Updated dependencies [c49471b]
- Updated dependencies [a16dc4f]
- Updated dependencies [e9eaa39]
- Updated dependencies [00ccc08]
- Updated dependencies [b956c14]
- Updated dependencies [e530477]
- Updated dependencies [4c369cb]
- Updated dependencies [71eec4e]
- Updated dependencies [4114d10]
- Updated dependencies [8fabdbd]
  - @laneflow/core@0.1.0
