# Design

## Context

A looping flow has no end, but a native scroller has one. The runtime gives the content element a fixed size, starts in its middle and, once scrolling ends, moves the layout origin to the view and the scroll position back to the middle (`rebase`). The content stays in place; only the scroll position and the thumb move.

## Decisions

### D1: Area relative to the viewport

The area is `50 × viewport` (at most `SPAN`, 1,000,000 px). In a 600 px flow that is 30,000 px: a thumb pixel moves about 50 px, and a gesture starting in the middle has 25 viewports before it reaches an edge, more than wheel and touch momentum covers. A fixed smaller size would be too small for tall flows and still too large for short ones. `SPAN` stays the bound for layout coordinates and drift offsets.

When the viewport size changes the area changes with it. `resize` keeps the view's offset from the middle; if that offset falls into the new edge band, it moves the layout origin to the view first, so the browser never clamps the position and the content does not jump.

### D2: Move back only near the edges

`rebase` returns early unless the view is within the outer eighth of the area. Inside the middle three quarters the thumb stays where the user left it. Near an edge a move cannot be avoided: an endless list on a finite scrollbar has to leave room for the next gesture.

### D3: Not while a pointer is down

A `pointerdown` on the flow sets a flag that `pointerup` and `pointercancel` on the window clear. `rebase` does nothing while it is set and runs once on release. This covers browsers without `scrollend`, whose idle timer could fire while the user holds the thumb still. Touch scrolling sends `pointercancel` when it starts, so it is not affected.

### D4: Window scroller unchanged

With `window`, the area is part of the page and user scrolling loops forward only; its rebase rule is left as it is.
