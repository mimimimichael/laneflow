---
'@laneflow/core': patch
'@laneflow/react': patch
'@laneflow/vue': patch
---

`@laneflow/react` and `@laneflow/vue` re-export the runtime types used in their props (such as `CellInfo`, `DriftOptions`, `FlowAnchor` and `Impression`), and `attachDebugOverlay` accepts anything with `inspect()`: a handle, a React or Vue ref, or the custom element.
