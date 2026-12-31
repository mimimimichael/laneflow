---
'@laneflow/core': minor
---

Add `@laneflow/core/element`: the `<lane-flow>` custom element with every runtime option as a property, scalar options as attributes, `laneflow-end-reached`, `laneflow-impression` and `laneflow-warning` events, `scrollToItem`, and a reading position that survives removal and moves. `renderToHtml` gets `tagName` to render the element on the server, and `createPauseButton` accepts any pausable object, including the element.
