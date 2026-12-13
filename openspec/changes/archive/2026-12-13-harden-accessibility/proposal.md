# Proposal

## Why

The practicality review found that laneflow's accessibility guarantees are thinner than the specs suggest: the pause control is optional and nothing tells an app that it is missing, the keyboard contract has gaps (Page Up/Down inside inputs, no way to leave the feed, Tab bound to a loop cycle instead of the entry item, focus lost when an item is removed, focused items under sticky headers), screen reader browse mode can run out of rendered items, articles have no accessible name, loading states are not announced, and fixed-size cells clip enlarged text. This is the third and last hardening block agreed with the maintainer.

## What Changes

- **Pause control:** a development warning when drift runs and no pause control is known. `createPauseButton` registers itself; apps with their own control or without users (signage) say so with `drift.pauseControl: 'custom' | 'none'`. The ready-made button uses a changing label only (no `aria-pressed`, which contradicted the label), meets the 24 × 24 px target size, and warns when it is placed after the feed.
- **Keyboard:** a complete key table. Page Up/Down are ignored in editable elements. Ctrl+Home and Ctrl+End leave the feed (APG feed pattern). In loops, Tab passes once through all items starting at the item focus entered on. When the focused item is removed, focus moves to the item now at its position instead of falling to the page. Revealing a focused item honors the scroller's `scroll-padding`.
- **Browse mode:** at least the next five items in reading order after the last visible item are always rendered, so a screen reader reading ahead does not hit the end of the DOM. A manual screen reader matrix becomes a release gate for 1.0.
- **Names and announcements:** `getLabel(item)` names each article (also on the server). An optional polite live region (`announce`) reports loading, loaded, end of list and failed requests, with replaceable texts.
- **Text size:** `getExtra` receives the root font size (`{ rem }`), and the flow re-measures when it changes, so extras written in rem grow with text-only zoom. Specified behavior at 400 % zoom (one lane, no two-dimensional scrolling for vertical flows) and with WCAG text spacing.

## Capabilities

### Modified Capabilities

- `accessibility`: pause control, keyboard table, browse-mode range, names, announcements, zoom and text spacing.
- `item-sizing`: extras can follow the root font size.
- `performance`: the core size ceiling rises from 12 to 13 kB.

## Impact

- `laneflow` runtime (`flow.ts`, `pause.ts`), layout measurement (`getExtra` context), `laneflow/server` (labels), `laneflow-react` (new props pass through).
- New public API: `drift.pauseControl`, `getLabel`, `announce`, `getExtra(item, index, { rem })`. All additive.
- Behavior change: the ready-made pause button no longer sets `aria-pressed`.
- Docs: accessibility page rewritten around the key table and checklist; runtime, React and CONTRIBUTING (release gate).

## Out of scope

- Measured (variable) text heights per tile; a later 0.x feature.
- Detecting screen reader browse mode; not possible from a web page.
