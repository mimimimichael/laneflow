---
'@laneflow/core': minor
---

Add drift: lanes move on their own at per-lane speeds, also in opposite directions. User input pauses drift, which eases back in after an idle delay; `pause()` and `resume()` control it from the app, and reduced motion keeps it off by default. Lanes with different speeds use the new round-robin placement, so they can drift apart for days with flat memory.
