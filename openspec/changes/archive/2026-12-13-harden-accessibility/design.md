# Design

## Context

Third hardening block after `harden-for-production` (H1–H7) and `measure-performance-honestly` (P1–P11). Covers review items 12–16. The maintainer approved the review's suggestions in order.

## Goals / Non-Goals

**Goals:** WCAG 2.2 AA conformance is achievable with default settings plus a pause control; failures an app can make are reported in development.

**Non-Goals:** variable measured text heights; detecting assistive technology.

## Decisions

### A1: The flow knows whether a pause control exists

WCAG 2.2.2 needs a pause mechanism for motion longer than five seconds; hover and focus holds do not count because they end by themselves. The runtime cannot see an app's own button, so the app declares it: `drift.pauseControl` is `'auto'` (default), `'custom'` or `'none'`. With `'auto'`, `createPauseButton` registers on the flow; if drift has been moving for five seconds without a registered button, a `no-pause-control` warning fires once. `'custom'` and `'none'` (unattended screens with no user) silence it. Warnings go through `onWarning` or, in development, the console, as before.

The ready-made button follows the W3C carousel pattern: a label that says what the button does next ("Pause motion" / "Resume motion") and no `aria-pressed`, because a toggle with `aria-pressed` must keep a constant label. It gets `min-width` and `min-height` of 24 px (WCAG 2.5.8) as inline styles an app can override. When it is connected after the feed in document order, a `pause-control-after-feed` warning fires: keyboard and screen reader users should reach it before the moving content.

Alternatives: always rendering a button inside the flow (laneflow does not own the root's surroundings, and signage needs none); a warning without opt-out (noise for signage).

### A2: Key table

| Key | Where | Effect |
| --- | --- | --- |
| Tab / Shift+Tab | last / first tab stop of an item | next / previous item, also unmounted ones; leaves the feed after one pass |
| Page Down / Page Up | item, not an editable element | next / previous item |
| Ctrl+End | anywhere in the feed | focus the first tab stop after the feed |
| Ctrl+Home | anywhere in the feed | focus the last tab stop before the feed |

Editable elements are `input`, `textarea`, `select` and `contenteditable`; there Page keys keep their native meaning. Tab still works from them because it never edits.

In a loop, one pass starts at the item focus entered on. Entering forward (from before the feed) the pass is that slot and the next n − 1; entering backward (Shift+Tab from after the feed, which lands on the last exposed cell) it is that slot and the previous n − 1. The previous rule bound the pass to the loop cycle, so entering at item 400 of 500 allowed only 100 Tab steps forward and then the user had to go the long way back.

### A3: Focus recovery

Before a render that can remove the focused cell (item replacement), the runtime records the focused slot's index. If focus is on `<body>` afterward and was inside the feed, the cell now at that index (clamped to the last item) receives focus, without scrolling the reading position. An empty feed moves focus to the feed element, which gets `tabindex="-1"` for that purpose.

### A4: `scroll-padding` on reveal

`reveal` reads the computed `scroll-padding-top/bottom` (or `-left/right`) of the scroller (the root, or the document element for `scroller: 'window'`) when focus moves, and keeps the item inside the padded view. Reading styles only on focus keeps drift frames free of style reads.

### A5: Browse-mode reach

Screen readers in browse mode read the DOM without moving focus, so overscan in pixels can end the DOM a few items after the visible area, and in a feed with five lanes that is often fewer than one item per lane. The runtime always mounts the five slots after the last visible slot in reading order, in addition to overscan. Five is a constant: enough to keep a reader going between renders, small enough not to matter for performance. Drift still moves content away from a browse cursor; the docs say so and the pause control is the remedy. A manual screen reader matrix (NVDA + Firefox, JAWS + Chrome, VoiceOver + Safari on macOS and iOS, TalkBack + Chrome) is added to the 1.0 release checklist; it cannot run in CI.

### A6: Names and announcements

`getLabel(item, index)` returns the article's accessible name and is written as `aria-label`, on the client and by `laneflow/server`. Apps that render a visible title can instead set `aria-labelledby` in `render`; the docs show both. `announce: true` (or an object of texts) adds a visually hidden `role="status"` element after the feed inside the root. Messages: loading ("Loading more items"), loaded (`(count) => \`${count} items loaded\``), end ("End of list") and failed ("Could not load more items"). Off by default: frequent announcements are noise for many users, so the app opts in.

### A7: Extras follow the root font size

`getExtra(item, index, { rem })` gets the root font size in px. The flow measures it with a hidden 1rem probe under a `ResizeObserver` and relayouts when it changes (text-only zoom, user stylesheets), keeping the reading position like any relayout. The server and `computeLayout` use 16 unless a `rem` option is given; a client with another size relayouts after takeover. Extras given in px keep today's behavior. WCAG text spacing (line height 1.5, paragraph spacing 2, letter spacing 0.12, word spacing 0.16 em) is met when the extra budgets one line height of 1.5em per line; the docs show this. At 400 % zoom a 1280 px wide window is 320 CSS px; vertical flows then show one lane and scroll only vertically (1.4.10), which the lane rules already produce and a test now asserts.

### A8: The core size ceiling rises from 12 to 13 kB

The additions in this change (key table, focus recovery, announcements, rem probe, pause-control check) bring the core and runtime to about 12.4 kB minified and gzipped. The ceiling is a guard against outliers, not a target (maintainer decision during the foundation work), so it moves to 13 kB rather than trimming accessibility features.

## Risks / Trade-offs

- The pause-control warning may surprise existing apps; it is development-only and has an opt-out.
- Five extra mounted slots cost a few cells; measured by the existing performance suite.
- A rem change causes a full relayout; it happens only on user zoom changes.
