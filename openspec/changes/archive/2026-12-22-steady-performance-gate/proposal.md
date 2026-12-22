# Proposal

## Why

The performance job turns red without a defect. It allows no missed frame in thousands, measured once on a shared machine. In 86,000 traced frames of unchanged code on CI machines, 5 were missed: at rare moments an append, a cell update and the browser's own work land in one frame. The memory check compared single samples, one of which was unusually low. A gate that fails by chance gets ignored.

## What Changes

- A dropped frame or a long task fails the build when it reproduces: the scenario is measured again, up to five rounds, until three agree.
- Missed frames in which the main thread had time to spare are reported as machine pauses instead of dropped frames. Their share is limited.
- Long tasks are judged by CPU time.
- The memory check compares medians.

No limit changes.

## Capabilities

### Modified Capabilities

- `performance`: smooth motion, appending, memory.

## Impact

`perf`, CI and the performance page of the docs. No change to the packages.
