---
'@laneflow/core': minor
'@laneflow/react': minor
---

Accessibility hardening: a development warning when drift runs without a pause control (`drift.pauseControl` to declare your own or none), a pause button without `aria-pressed` and with a 24 px target, a complete key table (Page keys stay in text fields, Ctrl+Home and Ctrl+End leave the feed, loops pass once from the entry item), focus recovery when the focused item is removed, `scroll-padding` respected on focus, five read-ahead items for screen reader browse mode, `getLabel` for article names (also on the server), an optional `announce` live region, and `getExtra(item, index, { rem })` with a relayout when the root font size changes.
