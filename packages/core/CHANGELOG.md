# @laneflow/core

## 0.2.0

### Minor Changes

- 53926fd: Add `drift.ignoreInput`: when `true`, user input (pointer, touch, hover, focus, wheel, keys and scrolling) neither pauses nor holds drift. Items stay clickable, scrolling works, and programmatic `pause()` / `resume()` still apply.

### Patch Changes

- 57989c3: Keep drift moving when the page is clicked outside the flow.
- 35da34a: Each package's README is generated from the repository README, so its npm page shows the same introduction, quick start, features, demos and documentation links. Each package's description now says in one sentence what it is.
- 1a1b3e4: Declare `engines.node` (`>=22.12.0`), the first Node line that can `require()` ESM packages.
- be9ce36: Show how to replace items in the React, Vue and Svelte guides. The test suite now also checks that every shared guide section has a code example, that the `<lane-flow>` element and the bindings match the option catalog and the runtime handle, and that every package and documentation track is registered in one place.
- 2476ed1: Add `@laneflow/svelte`: the `LaneFlow` component for Svelte 5, with an `item` snippet for item content, callback props (`onEndReached`, `onImpression`, `onWarning`), a handle through `bind:this`, and server rendering with hydration. The package ships its `.svelte` source through the `svelte` export condition, and the Svelte documentation track joins the docs.

## 0.1.0

### Minor Changes

- 3a6ff10: Accessibility hardening: a development warning when drift runs without a pause control (`drift.pauseControl` to declare your own or none), a pause button without `aria-pressed` and with a 24 px target, a complete key table (Page keys stay in text fields, Ctrl+Home and Ctrl+End leave the feed, loops pass once from the entry item), focus recovery when the focused item is removed, `scroll-padding` respected on focus, five read-ahead items for screen reader browse mode, `getLabel` for article names (also on the server), an optional `announce` live region, and `getExtra(item, index, { rem })` with a relayout when the root font size changes.
- df8b403: Add accessibility: feed semantics with positions and a busy state while loading, item-order DOM, keyboard navigation in item order (Tab, Page Down, Page Up) also to items that are not rendered yet, loop repetitions hidden from assistive technology, a `label` option, and the ready-made `createPauseButton`.
- f6c64b8: Drift runs on the compositor by default: cells move by Web Animations and the main thread only works when cells mount or leave, about five times less main-thread time in our measurements. `drift.engine: 'frame'` selects the previous frame loop, which also runs where Web Animations are missing or drift is faster than one viewport per half second.
- e6f23bf: Add the layout engine: `computeLayout()` and incremental `createLayout()` with ratio plus `extra` sizing, responsive lane breakpoints, gaps and padding, and shortest-lane placement that keeps items in their lane while resizing within a breakpoint.
- f4a2a06: Add the DOM runtime `createLaneFlow`: own-element and page scrolling, per-lane virtualization with overscan, scroll anchoring on relayout, focused items stay mounted, infinite loading with one request per end, and wheel handling for horizontal lanes.
- 0827b3e: Add drift: lanes move on their own at per-lane speeds, also in opposite directions. User input pauses drift, which eases back in after an idle delay; `pause()` and `resume()` control it from the app, and reduced motion keeps it off by default. Lanes with different speeds use the new round-robin placement, so they can drift apart for days with flat memory.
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
- b956c14: Add server rendering in the new `@laneflow/core/server` entry point: `renderServerLayout` and `renderToHtml` put the first items into the HTML, positioned exactly for every lane count with container queries and `calc()`, and `createLaneFlow` takes over server-rendered items without a shift.
- e530477: Drift can follow music: `bpmToSpeed(bpm, distancePerBeat)` turns a tempo into a drift speed. Changing the drift speed while lanes move no longer makes them jump with the compositor engine; they continue from where they are at the new speed.
- 4c369cb: Add impression events (`onImpression` with time and share thresholds, one per visible period, repetition flag, nothing while hidden), `scrollTo` by key or index with alignment and smooth motion, `inspect()`, and the debug overlay in the separate `@laneflow/core/debug` entry point.
- 4114d10: Add `@laneflow/core/element`: the `<lane-flow>` custom element with every runtime option as a property, scalar options as attributes, `laneflow-end-reached`, `laneflow-impression` and `laneflow-warning` events, `scrollToItem`, and a reading position that survives removal and moves. `renderToHtml` gets `tagName` to render the element on the server, and `createPauseButton` accepts any pausable object, including the element.
- 8fabdbd: Place items lazily and add windowed `query()`, seamless looping in both directions (`loop`, `setExhausted()`), and `rebase()` / `evict()` for flows that run indefinitely. Rects now carry `slot` and `cycle`; `getLaneItems()` is renamed to `getLaneSlots()`.

### Patch Changes

- e20b644: `@laneflow/react` and `@laneflow/vue` re-export the runtime types used in their props (such as `CellInfo`, `DriftOptions`, `FlowAnchor` and `Impression`), and `attachDebugOverlay` accepts anything with `inspect()`: a handle, a React or Vue ref, or the custom element.
- b94a9b4: An empty feed that may still receive items is marked `aria-busy="true"`, on the server and in the browser, so it is never exposed as a feed without articles.
- 6d808b0: Keep scrolling smooth deep into long, partly placed lists: the content size estimate no longer sums every placed item on each frame.
- e20b644: Each package now ships its docs as Markdown in `docs/`, with an `AGENTS.md` that points coding agents to them, and a README.
- d85d0d0: Skip `null` and `undefined` entries in the items instead of crashing (indices keep referring to the items array), put cell edges on device pixels so borders and images stay sharp, and warn when lanes would be under a pixel wide.
- 4eaa64d: Check long item lists for missing entries natively, so setting 100,000 items no longer adds milliseconds to the first screen.
  
  Compositor drift keeps twice the distance to its next update mounted and updates without waiting for a frame, so lanes stay filled while the main thread is busy for up to half a second.
- c49471b: Round-robin lanes measure items lazily, only up to the position in reach, and keep their measurements when items are appended: the first screen of 100,000 items no longer reads every item's size, and appending a page no longer measures the whole list again. Layouts also stop allocating arrays sized to the whole list when items change.
- a16dc4f: Make the native scrollbar usable while looping: the scrollable area is 50 viewports instead of 1,000,000 px, so dragging the thumb moves the content at a controllable pace, and the scroll position moves back to the middle only near the edges and never while the thumb is held, so the thumb no longer jumps back to the center.
- 00ccc08: Drift does no work while it rests: during the idle delay and while hover, focus or a pointer holds it, the runtime sleeps on a timer instead of rendering identical frames. Unchanged values are no longer written to the DOM every frame, and per-frame collections are reused.
- 71eec4e: Add `@laneflow/vue`: the `LaneFlow` component for Vue 3.5 and later, with the default slot for item content, `@end-reached`, `@impression` and `@warning` listeners, a template ref with the runtime handle, KeepAlive support and server rendering with hydration. The runtime now restores a reading position near the end of the content exactly, instead of a few items early.
