# Design

## Decisions

### D1: Photos instead of drawings

Replaces decision D5 of `demo-gallery` for products and prints; brand logos stay drawn. The photos were generated with an image model for this project. They are part of the repository, so the demos still need no other host and look the same in every test run.

### D2: 36 products, repeated only in long lists

In the demos about 15 pictures are enough that none shows twice in one view. Product details and the mixed feed list the 36 products three times, so there is something to scroll. The filter, the gallery and the shop window list each product once: a filter would put copies next to each other, and lanes that run against each other would let them meet.

### D3: Two sizes as WebP

800 pixels on the long side for tiles, 1600 for the lightbox. All 72 files take about 2 MB, and a page loads only the pictures of rendered tiles.

### D4: The README picture embeds its photos

GitHub shows the SVG as an image, and such an SVG may not load other files. The script embeds each photo once, 300 pixels wide. That makes the file about 200 kB.
