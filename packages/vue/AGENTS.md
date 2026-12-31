# @laneflow/vue: notes for coding agents

`@laneflow/vue` is the Vue binding of laneflow: one `LaneFlow` component that renders endless, virtualized, optionally drifting lanes of items with known aspect ratios. It supports Vue 3.5 and later, server rendering and `KeepAlive`.

Read the docs in `docs/` before writing code; start with `docs/index.md`. They match this installed version and show Vue code only.

- `docs/vue.md`: quick start.
- `docs/vue-guide.md`: every feature with Vue.
- `docs/vue-api.md`: every prop and listener, the exposed methods, the types and the warnings.
- `docs/concepts.md`: the vocabulary (lanes, extra, slot, cycle, drift).

Rules that are easy to get wrong:

- Every item needs a stable `get-key`, a `get-aspect-ratio` (width / height) and the default slot `#default="{ item, info }"`. laneflow never measures the DOM; text below an image goes into `get-extra`, in pixels.
- The component fills its nearest positioned ancestor: that ancestor needs a size.
- Append by passing a new array that starts with the old items; anything else replaces the items.
- `@end-reached` is a callback: return the loading promise from it, and set `exhausted` when no more items exist.
- A drifting flow needs a pause control: call `pause()` / `resume()` through a template ref from a button before the flow, and set `drift.pauseControl: 'custom'`.

The full docs, also for other frameworks: https://mimimimichael.github.io/laneflow/llms-vue.txt
