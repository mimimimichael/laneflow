---
'@laneflow/core': minor
'@laneflow/react': minor
'@laneflow/vue': minor
---

Flows work where they are embedded:

- Right-to-left pages: horizontal lanes start at the right instead of staying empty, and vertical lanes count from the right, also in server-rendered markup.
- A flow that is hidden with `display: none` and shown again keeps its position; drift and impressions rest meanwhile.
- Inside a shadow tree, the focused item stays mounted, focus recovers when its item is removed, and Ctrl+Home and Ctrl+End leave the feed.
- React and Vue: a flow without a load handler is no longer busy, the `loop-not-exhausted` warning appears, `rem` works in React, and accessors can be added or removed later. Each flow gets its own `id` by default.
- `rem` and `getLabel` apply when they change on a running flow, and a `duplicate-key` warning names two items with the same key.
