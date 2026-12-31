---
'@laneflow/react': patch
---

Cells render again only when their item, cell info or `children` change, so appending items with a stable `children` function no longer re-renders every visible cell.
