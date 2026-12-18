# Proposal

## Why

While looping, the own scroller's scrollable area was 1,000,000 px, whatever the viewport. Dragging the native scrollbar's thumb by one pixel moved the content by about 1,700 px in a 600 px tall flow, so the thumb was useless. Any useful drag also went past a quarter of that area, and once scrolling ended the position was moved back to the middle: the thumb jumped back to the center, drift running or paused. Without `scrollend`, the same could happen during a drag, after 150 ms without movement.

## What Changes

- While looping, the own scroller's area is 50 viewports (at most 1,000,000 px), so a thumb pixel moves the content by tens of pixels.
- The scroll position is moved back to the middle only when scrolling ends within the outer eighth at either edge. Elsewhere, the thumb stays where the user left it.
- It is never moved while a pointer is down on the flow, so a held thumb is not pulled from under the cursor; releasing the pointer moves it if needed.
- The `window` scroller is unchanged.

## Capabilities

### Modified Capabilities

- `user-scroll`: native scrollbar while looping.

## Impact

- `packages/core/src/runtime/flow.ts` (`resize`, `rebase`, pointer tracking) and `flow.browser.test.ts`. No API change. A patch changeset.
