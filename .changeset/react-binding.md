---
'@laneflow/react': minor
'@laneflow/core': minor
---

Add the React binding: `LaneFlow` renders items with a `children` function, works with React 18 and 19 and in StrictMode, renders the first items on the server and takes over without a shift, and exposes `pause`, `resume`, `scrollTo` and `inspect` through `ref`. The runtime gains `hydrate: false` for frameworks that own their server markup, and marks every cell with `data-laneflow-slot` and the content element with `data-laneflow-content`.
