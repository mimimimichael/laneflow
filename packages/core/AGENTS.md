# laneflow: notes for coding agents

`@laneflow/core` renders endless, virtualized, optionally drifting lanes of items with known aspect ratios. This package holds the plain JavaScript API and the `<lane-flow>` custom element. For React use `@laneflow/react`, for Vue `@laneflow/vue`.

Read the docs in `docs/` before writing code; start with `docs/index.md`. They match this installed version.

- Plain JavaScript: `docs/js.md` (quick start), `docs/js-guide.md` (every feature), `docs/js-api.md` (every option and method).
- Custom element: `docs/web-component.md`, `docs/web-component-guide.md`, `docs/web-component-api.md`.
- How it works: `docs/concepts.md` first, then layout, looping, drift, server rendering, accessibility.

Entry points: `@laneflow/core` (`createLaneFlow`, `createPauseButton`, `computeLayout`, `createLayout`), `@laneflow/core/element` (`defineLaneFlow`), `@laneflow/core/server` (`renderToHtml`, `renderServerLayout`), `@laneflow/core/debug` (`attachDebugOverlay`).

Rules that are easy to get wrong:

- Every item needs a stable `getKey`, a `getAspectRatio` (width / height) and `render`. laneflow never measures the DOM; text below an image goes into `getExtra`, in pixels.
- With the default `scroller: 'self'`, the flow fills its nearest positioned ancestor: that ancestor needs a size.
- Append by passing a new array that starts with the old items; anything else replaces the items.
- A drifting flow needs a pause control (`createPauseButton(flow)` placed before it), or `drift.pauseControl: 'custom'` / `'none'`.
- On the element, laneflow's `scrollTo` is `scrollToItem`; loading uses the `laneflow-end-reached` event with `event.detail.waitUntil(promise)`.

The full docs, also for other frameworks: https://mimimimichael.github.io/laneflow/llms.txt
