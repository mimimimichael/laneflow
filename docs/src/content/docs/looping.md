---
title: Looping
description: How laneflow repeats a finite list as an endless, seamless flow.
---

With `loop: true`, a flow never ends. Once the source has no more items, the sequence repeats: item 1 follows item n, in both directions, without a visible seam.

```ts
const layout = createLayout({ getKey, getAspectRatio, lanes: 4, loop: true })
layout.setItems(products)
layout.setExhausted(true) // the source has no more pages: start repeating
```

## Slots and cycles

A looping flow is an endless sequence of **slots**. Slot `0` to `n - 1` are your items; slot `n` is item `0` again, slot `-1` is item `n - 1`. Every rect carries:

| Field | Meaning |
| --- | --- |
| `slot` | Position in the endless sequence; unique, use it as the render key |
| `index` | Index of the item in your array |
| `key` | Your item's key |
| `cycle` | How often the sequence repeated before this slot: `0` for the originals, `1` for the first repetition, `-1` before the start |

Because every repetition has its own slot, the same product can be on screen twice at once without key conflicts.

## Seamless in both directions

Repetitions are placed with the same rule as everything else: each one goes into the lane that is currently shortest. That is why there is no seam, gap or jump where the sequence starts over.

Before the start, the rule is mirrored: each earlier slot goes into the lane whose top is lowest. Lanes that drift backward, or users who scroll up, never run out of content.

## Loading comes first

Looping only starts once the source is exhausted: `exhausted: true` in the runtime, `setExhausted(true)` on a layout. `loop: true` alone does nothing yet, and in development the runtime warns about it when nothing could ever exhaust the source.

Until then, the end of the items is a real end, and infinite loading can request the next page. If more items arrive after all, call `setExhausted(false)` and set the new items: the repetitions are replaced by the real items.

## Running forever

A screen can run for weeks. Two methods keep it fast and its memory flat:

- `rebase(position)` moves the coordinate origin close to `position` and returns the distance it moved. Subtract that distance from your scroll offset. Coordinates stay small, so browsers never hit their maximum element size.
- `evict(start, end)` forgets slots far outside the visible range. If they are needed again, they are placed again, seamlessly.

The runtime (`createLaneFlow` and the React component) does both automatically. A simulated week of continuous drift at 60 px/s is part of the test suite: coordinates stay below 100,000 px and fewer than 400 slots are kept in memory.

## Limits

- **Small catalogs.** With fewer items than fit on screen, the same item is visible several times at once. Every copy works with a pointer; only one copy of each item is exposed to screen readers and the tab order (see [Accessibility](../accessibility/)).
- **Footers.** A looping flow has no end, so content below it is unreachable. Put footers and legal links elsewhere, for example in a menu or a fixed bar.
- **Resizing across a breakpoint** while looping restarts the placement at the first remembered slot. Items are redistributed for the new lane count, as they are without looping.
