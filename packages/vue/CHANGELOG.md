# @laneflow/vue

## 0.1.0

### Minor Changes

- 87d6e2a: Flows work where they are embedded:
  
  - Right-to-left pages: horizontal lanes start at the right instead of staying empty, and vertical lanes count from the right, also in server-rendered markup.
  - A flow that is hidden with `display: none` and shown again keeps its position; drift and impressions rest meanwhile.
  - Inside a shadow tree, the focused item stays mounted, focus recovers when its item is removed, and Ctrl+Home and Ctrl+End leave the feed.
  - React and Vue: a flow without a load handler is no longer busy, the `loop-not-exhausted` warning appears, `rem` works in React, and accessors can be added or removed later. Each flow gets its own `id` by default.
  - `rem` and `getLabel` apply when they change on a running flow, and a `duplicate-key` warning names two items with the same key.
- e530477: Drift can follow music: `bpmToSpeed(bpm, distancePerBeat)` turns a tempo into a drift speed. Changing the drift speed while lanes move no longer makes them jump with the compositor engine; they continue from where they are at the new speed.
- 71eec4e: Add `@laneflow/vue`: the `LaneFlow` component for Vue 3.5 and later, with the default slot for item content, `@end-reached`, `@impression` and `@warning` listeners, a template ref with the runtime handle, KeepAlive support and server rendering with hydration. The runtime now restores a reading position near the end of the content exactly, instead of a few items early.

### Patch Changes

- e20b644: `@laneflow/react` and `@laneflow/vue` re-export the runtime types used in their props (such as `CellInfo`, `DriftOptions`, `FlowAnchor` and `Impression`), and `attachDebugOverlay` accepts anything with `inspect()`: a handle, a React or Vue ref, or the custom element.
- e20b644: Each package now ships its docs as Markdown in `docs/`, with an `AGENTS.md` that points coding agents to them, and a README.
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
