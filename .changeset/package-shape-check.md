---
'@laneflow/core': patch
'@laneflow/react': patch
'@laneflow/vue': patch
---

Declare `engines.node` (`>=22.12.0`), the first Node line that can `require()` ESM packages. The bindings now depend on `@laneflow/core` with a caret range (`^0.1.0`) instead of an exact version, so a binding installed alongside a different 0.1.x core shares one copy.
