# Tasks

## 1. Fix

- [x] 1.1 `drift.hold` settles only for input or an active hold
- [x] 1.2 The runtime ends the pointer hold only after a press on the flow

## 2. Tests and release

- [x] 2.1 Unit test: ending a hold that never started leaves drift moving
- [x] 2.2 Browser test: a click outside the flow leaves drift moving, in both engines
- [x] 2.3 Traceability map and patch changeset
