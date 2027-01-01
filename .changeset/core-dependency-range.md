---
'@laneflow/react': patch
'@laneflow/vue': patch
---

Widen the `@laneflow/core` dependency from the exact version to `^0.1.0`, so a binding installed alongside a different 0.1.x core shares one copy instead of installing core twice.
