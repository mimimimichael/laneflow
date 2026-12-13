# Design

## Context

Measurements in December 2026 with Chromium's timeline trace, at the calibrated reference speed (about 6x CPU throttling), 5 drifting lanes, 10,000 items:

| Stage per frame | text tiles | image tiles (core) | image tiles (React) |
| --- | --- | --- | --- |
| script (rAF) | 1.0–1.4 ms | 1.2 ms | 1.6 ms |
| style (UpdateLayoutTree) | 0.6–0.8 ms | 0.75 ms | 1.0 ms |
| layerize | 0.6–0.8 ms | 0.7 ms | 0.9 ms |
| pre-paint, layout, paint | 0.3–0.4 ms | 0.4 ms | 0.5 ms |
| **total** | about 2.5–3.3 ms | about 3.1 ms | about 3.9 ms |

Paint happened in about 6 % of frames: when new cells mount and when their images finish decoding. Cells that only move are not repainted.

## Decisions

### P1: Measure the whole main-thread frame from a trace

The suite records `devtools.timeline` trace events on the renderer main thread and sums script, style, layout, pre-paint, paint, layerize and commit per frame. Budget: 6 ms, about a third of a 60 Hz frame, leaving room for the application and the compositor. The 2 ms script budget stays as a finer gate.

### P2: No `will-change` on cells

Promoting every cell with `will-change: transform` did not reduce paint (already rare) or layerize time measurably, and adds a GPU layer per cell, which costs memory on low-end devices. Per-lane wrappers would move each lane with one write but break document order, which must equal item order for screen readers (reading-order requirement). Cells keep one `transform` write per frame. The paint gate catches a regression to per-frame repaint.

### P3: Realistic tiles

The harness makes 48 distinct JPEG images on a canvas at startup and serves them as blob URLs, so image tiles decode real pictures without a network. Tiles have an image and a 24 px caption (`getExtra`).

### P4: React measured through a bundled harness

`perf/react-harness.tsx` is bundled with Vite to `perf/dist/react.js` before the suite runs. It mounts the same flow through `laneflow-react`. The append budget for React is 16 ms (8 ms for the core): React reconciles the component and its portals. Cells are memoized, so an append re-renders only cells whose item or info changed when `children` is stable.

### P5: Frame drops relative to the measured frame

A frame counts as dropped when its interval exceeds 1.5 times the median interval of the run, so the gate means the same on 50, 60, 120 and 144 Hz displays. The expected frame count still assumes at least 60 Hz.

### P6: Input responsiveness through Event Timing

Clicks during drift are measured with the Event Timing API (input to next frame). Budget: 100 ms at the reference speed, half of the 200 ms "good" INP threshold.

### P7: Server CSS bound

Server CSS grows with items times lane-count ranges (about 250 bytes per item and range). The bound is 300 bytes per item and range, uncompressed; the docs explain the trade-off of `count`.

### P8: Honest reference

The reference is a calibrated main-thread regression gate. It does not model a GPU, rasterization or a specific device, and the docs say so. Before 1.0, the suite's scenarios are run on a real low-end device (a budget Android phone or a Raspberry Pi class player) and the results are published with the release.

### P9: Direct transforms, not CSS custom properties

Measured in a separate trace (60 tiles in 5 lanes moving every frame, 6x throttling): writing each cell's `transform` cost 1.8–2.5 ms of style recalculation per frame; moving the lanes with five custom properties on the container, which the cells use in `calc()`, cost 5.1–6.4 ms, because a custom property on the container invalidates the style of every descendant, including the tile content. Cells keep direct transform writes.

### P10: No work while drift rests

An audit of the runtime for CPU waste found:

- The frame loop kept running while drift rested (idle delay, holds), rendering identical frames. Drift now reports when it can move again (`restingUntil`), and the runtime sleeps with one timer until then. A hold that expires while sleeping starts the idle delay at its expiry time.
- Unchanged values were written every frame (`aria-busy`, the content size, transforms of resting cells). Every write is now compared with the last value.
- The collections built per frame (the next cell map, the sorted slot list, the exposed set) are reused. A `render` callback that updates the flow re-renders in the next frame, so the reused collections are never in use twice.
- The scroll position is read once per frame, before any write. The trace showed no forced layout in the old code either; a perf scenario now guards it.

Not changed, and why: per-cell `transform` (P9); `requestAnimationFrame` for motion and `ResizeObserver` for sizes (already event-driven); passive listeners except keyboard and the horizontal wheel redirect, which must call `preventDefault`. Rect objects from layout queries are still allocated per frame; pooling them is left for the compositor spike, which may remove per-frame queries altogether.

### P11: `scrollend` instead of a guessed scroll end

The coordinate rebase of looping flows waited for 150 ms without scroll events to guess that scrolling ended. Where the browser fires `scrollend` (all current engines, Safari since 2026), the runtime rebases on that event and sets no timer per scroll event; the timer remains as a fallback.

## Risks / Trade-offs

- Trace-based numbers vary by about ±20 % between runs on shared machines; the 6 ms budget has about 2x headroom over current results.
- The paint gate (15 %) is coarse: it catches per-frame repaint, not a few extra paints.
