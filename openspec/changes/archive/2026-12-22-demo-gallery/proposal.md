# Proposal

## Why

The Demos section held a single demo, and it opened a large panel as soon as the pointer crossed a tile, which covered the neighbours before anyone asked for it. People come to a demos section to see how to build the things they need.

## What Changes

- The hover panel demo becomes **Product details on click**. Pointing at a tile does nothing.
- Five new demos: filter and sort, gallery with lightbox, mixed feed, logo marquee, shop window screen.
- An overview page with a card per demo; the home page links to it.
- `/demos/hover-panels/` redirects to the new page.

## Capabilities

### Modified Capabilities

- `documentation`: demos for common tasks.

## Impact

- `docs` and `e2e` only. No package changes, so no changeset.
