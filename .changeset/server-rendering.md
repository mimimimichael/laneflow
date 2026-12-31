---
'@laneflow/core': minor
---

Add server rendering in the new `@laneflow/core/server` entry point: `renderServerLayout` and `renderToHtml` put the first items into the HTML, positioned exactly for every lane count with container queries and `calc()`, and `createLaneFlow` takes over server-rendered items without a shift.
