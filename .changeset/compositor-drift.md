---
'@laneflow/core': minor
---

Drift runs on the compositor by default: cells move by Web Animations and the main thread only works when cells mount or leave, about five times less main-thread time in our measurements. `drift.engine: 'frame'` selects the previous frame loop, which also runs where Web Animations are missing or drift is faster than one viewport per half second.
