---
'@laneflow/vue': minor
'@laneflow/core': patch
---

Add `@laneflow/vue`: the `LaneFlow` component for Vue 3.5 and later, with the default slot for item content, `@end-reached`, `@impression` and `@warning` listeners, a template ref with the runtime handle, KeepAlive support and server rendering with hydration. The runtime now restores a reading position near the end of the content exactly, instead of a few items early.
