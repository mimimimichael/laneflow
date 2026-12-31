---
'@laneflow/core': patch
---

Round-robin lanes measure items lazily, only up to the position in reach, and keep their measurements when items are appended: the first screen of 100,000 items no longer reads every item's size, and appending a page no longer measures the whole list again. Layouts also stop allocating arrays sized to the whole list when items change.
