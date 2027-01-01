# @laneflow/svelte: notes for coding agents

`@laneflow/svelte` is the Svelte binding of laneflow: one `LaneFlow` component that renders endless, virtualized, optionally drifting lanes of items with known aspect ratios. It supports Svelte 5, server rendering and hydration.

Read the docs in `docs/` before writing code; start with `docs/index.md`. They match this installed version and show Svelte code only.

- `docs/svelte.md`: quick start.
- `docs/svelte-guide.md`: every feature with Svelte.
- `docs/svelte-api.md`: every prop, the handle, the types and the warnings.
- `docs/concepts.md`: the vocabulary (lanes, extra, slot, cycle, drift).

Rules that are easy to get wrong:

- Every item needs a stable `getKey`, a `getAspectRatio` (width / height) and the `item` snippet `{#snippet item(product, info)}`. laneflow never measures the DOM; text below an image goes into `getExtra`, in pixels.
- The component fills its nearest positioned ancestor: that ancestor needs a size.
- Append by passing a new array that starts with the old items; anything else replaces the items.
- `onEndReached` is a callback prop: return the loading promise from it, and set `exhausted` when no more items exist.
- A drifting flow needs a pause control: call `pause()` / `resume()` on the handle from `bind:this` from a button before the flow, and set `drift.pauseControl: 'custom'`.

The full docs, also for other frameworks: https://mimimimichael.github.io/laneflow/llms-svelte.txt
