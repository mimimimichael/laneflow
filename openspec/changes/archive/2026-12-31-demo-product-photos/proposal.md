# Proposal

## Why

The demos and the README show drawn placeholder products. They look dull and say little about how laneflow feels with real pictures.

## What Changes

- 36 product photos replace the drawn products and prints in the demos, with matching names, prices and texts.
- The gallery loads a small picture on the wall and the large one in the lightbox.
- The animated picture in the README shows the same photos.

## Capabilities

### Modified Capabilities

- `documentation`: where the demo pictures come from, and that none shows twice in one view.

## Impact

- `docs`, `e2e`, the README picture and its script only. No package changes, so no changeset.
- `sharp`, already used by Astro, becomes a direct development dependency for the README script.
