# Proposal

## Why

The practicality review found that the performance suite is a sound main-thread regression gate but claims more than it measures: it times script only, while style recalculation and layerization take more than half of every drift frame; its tiles are plain text; the React binding is not measured; dropped frames are judged against a hard-coded 60 Hz; and it says the reference "approximates a Pi 5" without a measurement on one. This is block 2 of the hardening agreed with the maintainer.

## What Changes

- The reference is described as what it is: a calibrated main-thread regression gate in headless Chromium. GPU, rasterization and real-device behavior are out of its reach; a measured run on a real low-end device is a release requirement for 1.0.
- A full-frame budget from a browser trace: script, style, layout, pre-paint, paint and layerization per frame under 6 ms.
- Moving cells are not repainted: paints occur in under 15 % of drift frames.
- Realistic tiles: image and caption tiles, decoded JPEGs.
- The React binding is measured with the same full-frame budget and an append budget.
- Input responsiveness: a click during drift reaches its next frame within 100 ms.
- Dropped frames are judged against the measured frame interval, not 60 Hz.
- The soak test also checks DOM nodes and event listeners.
- Server CSS size is bounded per item and lane-count range; hydration causes no layout shift.
- The React binding re-renders a cell only when its item, cell info or `children` change.

## Capabilities

### Modified Capabilities

- `performance`: honest reference, full-frame and paint budgets, realistic tiles, React, input, refresh rate, DOM counters, server CSS size.
- `server-rendering`: hydration measured with the Layout Instability API.

## Impact

- `perf/` harness and suite, a React harness bundle built with Vite, root dev dependencies (vite, react, react-dom, laneflow-react).
- `laneflow-react`: memoized cells.
- Docs: performance page.

## Out of scope

- A real-device run (a release requirement, done by hand before 1.0).
- Headed GPU runs in CI: tried under Xvfb, which renders with a software GPU and reports a different, not more realistic, pipeline.
- Device-pixel snapping and an injectable clock for synchronized screen walls (feature work).
