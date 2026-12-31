# @laneflow/react: notes for coding agents

`@laneflow/react` is the React binding of laneflow: one `LaneFlow` component that renders endless, virtualized, optionally drifting lanes of items with known aspect ratios. It supports React 18 and 19, StrictMode and server rendering.

Read the docs in `docs/` before writing code; start with `docs/index.md`. They match this installed version and show React code only.

- `docs/react.md`: quick start.
- `docs/react-guide.md`: every feature with React.
- `docs/react-api.md`: every prop, the ref handle, the types and the warnings.
- `docs/concepts.md`: the vocabulary (lanes, extra, slot, cycle, drift).

Rules that are easy to get wrong:

- Every item needs a stable `getKey`, a `getAspectRatio` (width / height) and the `children` function `(item, info) => ReactNode`. laneflow never measures the DOM; text below an image goes into `getExtra`, in pixels.
- The component fills its nearest positioned ancestor: that ancestor needs a size.
- Append by passing a new array that starts with the old items; anything else replaces the items.
- Return the loading promise from `onEndReached`, and set `exhausted` when no more items exist.
- A drifting flow needs a pause control: call `pause()` / `resume()` on the ref from a button before the flow, and set `drift.pauseControl: 'custom'`.
- Callbacks may be new functions on every render; no `useCallback` needed. Objects are compared by value.

The full docs, also for other frameworks: https://mimimimichael.github.io/laneflow/llms-react.txt
