# Design

## Decisions

### D1: One page per task, not per option

The guides already explain every option. Demos start from what someone wants to build in a storefront or on a screen, and combine the options that takes. Six tasks cover vertical and horizontal lanes, drift, looping, replacing items, scroll-to and live content.

### D2: Click opens details, hover does nothing

A panel that covers other items needs intent. A click or Enter is intent, a passing pointer is not, and touch screens have no hover. The trigger is a button with `aria-expanded`. The panel still grows in place, over its neighbours, because sizes are fixed per key.

### D3: The shown code is the running code

Each demo is a TypeScript function, an HTML file and a stylesheet in `docs/src/snippets/js/demos`. The page renders the files and runs them, so the code cannot drift from the demo. Each file set is complete on its own, at the price of a few repeated lines of CSS.

### D4: Plain TypeScript only

The demos are framework-neutral recipes. Four versions of six demos would be 24 programs to keep equal. The overview says how to carry them over to React and Vue. Rejected for now: framework tabs on every demo.

### D5: Drawn sample data

Products, prints and logos are SVGs generated in `docs/src/data/shop.ts`: no network, no licences, the same in every test run.

### D6: Glide with FLIP on `translate`

View transitions would lift tiles out of the scroller and paint them over the page. Cells are placed with `transform`, so animating the separate `translate` property keeps them clipped by the flow and leaves laneflow's positions alone.
