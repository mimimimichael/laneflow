---
'@laneflow/core': patch
---

Drift does no work while it rests: during the idle delay and while hover, focus or a pointer holds it, the runtime sleeps on a timer instead of rendering identical frames. Unchanged values are no longer written to the DOM every frame, and per-frame collections are reused.
