---
'@laneflow/core': patch
---

Check long item lists for missing entries natively, so setting 100,000 items no longer adds milliseconds to the first screen.

Compositor drift keeps twice the distance to its next update mounted and updates without waiting for a frame, so lanes stay filled while the main thread is busy for up to half a second.
