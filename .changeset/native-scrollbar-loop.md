---
'@laneflow/core': patch
---

Make the native scrollbar usable while looping: the scrollable area is 50 viewports instead of 1,000,000 px, so dragging the thumb moves the content at a controllable pace, and the scroll position moves back to the middle only near the edges and never while the thumb is held, so the thumb no longer jumps back to the center.
