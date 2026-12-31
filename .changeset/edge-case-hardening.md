---
'@laneflow/core': patch
---

Skip `null` and `undefined` entries in the items instead of crashing (indices keep referring to the items array), put cell edges on device pixels so borders and images stay sharp, and warn when lanes would be under a pixel wide.
