# laneflow

Endless, drifting, virtualized lanes for storefronts and screens.

Items keep their aspect ratio and fill lanes, like a masonry grid. Only what is visible exists in the DOM, so a flow of 100,000 products costs the same per frame as one of 1,000. Flows can load more while people scroll, loop seamlessly once the catalog ends, and drift on their own for unattended screens, with lanes even moving in opposite directions.

**[Documentation and live demos](https://mimimimichael.github.io/laneflow/)**

laneflow is the successor of [react-lanelayout](https://github.com/mimimimichael/react-lanelayout); see [Migrating from react-lanelayout](https://mimimimichael.github.io/laneflow/migration/).

## Features

- **Ratio layout with extras**: every item keeps its format, plus a fixed extra size such as a caption.
- **Vertical, horizontal and responsive**: lane count from breakpoints, measured on the flow itself.
- **Virtualized and endless**: infinite loading, seamless looping, flat memory over days of drift.
- **Drift**: lanes move on their own, at their own speeds, pause while people interact and respect reduced motion.
- **Server rendering**: the first items in the HTML, positioned by CSS for every lane count, taken over without a shift.
- **Accessible**: a feed of articles, keyboard navigation, a pause control, tested with axe in three browser engines.
- **Small and fast**: no dependencies, under 15 kB min+gzip for core and runtime, budgets enforced in CI ([Performance](https://mimimimichael.github.io/laneflow/performance/)).
- **Framework-free core**, with bindings for React 18 and 19 and for Vue 3.5 and later, and a `<lane-flow>` custom element for everything else.

## Status

laneflow is in development and not published to npm yet. Versions stay at 0.x until the 1.0 release. Package names are placeholders until the npm scope is decided.

## Quick start

Plain JavaScript or TypeScript:

<!-- snippet: docs/src/snippets/js/quick-start.ts -->
```ts
import { createLaneFlow } from 'laneflow'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

declare const products: Product[]
declare function loadMore(): Promise<void>

// The flow fills its nearest positioned parent and scrolls inside it.
const root = document.querySelector<HTMLElement>('#products')
if (!root) throw new Error('#products is missing')

const flow = createLaneFlow(root, {
  label: 'Products',
  items: products,
  getKey: (product) => product.sku,
  getAspectRatio: (product) => product.width / product.height,
  getExtra: () => 56, // a caption below each image, in pixels
  lanes: { 0: 2, 640: 3, 960: 4 },
  gap: 12,
  render: (cell, product) => {
    cell.textContent = product.name
  },
  onEndReached: loadMore,
})

// Later, when the next page has arrived:
flow.update({ items: products })
```

React:

<!-- snippet: docs/src/snippets/react/quick-start.tsx -->
```tsx
import { LaneFlow } from 'laneflow-react'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

export function Products({
  products,
  exhausted,
  loadMore,
}: {
  products: Product[]
  exhausted: boolean
  loadMore: () => Promise<void>
}) {
  return (
    <div style={{ position: 'relative', height: 600 }}>
      <LaneFlow
        label="Products"
        items={products}
        getKey={(product) => product.sku}
        getAspectRatio={(product) => product.width / product.height}
        getExtra={() => 56}
        lanes={{ 0: 2, 640: 3, 960: 4 }}
        gap={12}
        exhausted={exhausted}
        onEndReached={loadMore}
      >
        {(product) => <a href={`/p/${product.sku}`}>{product.name}</a>}
      </LaneFlow>
    </div>
  )
}
```

## Packages

| Package | Contents |
| --- | --- |
| `laneflow` | Core layout engine and DOM runtime; `laneflow/element` for the `<lane-flow>` custom element, `laneflow/server` for server rendering, `laneflow/debug` for the debug overlay |
| `laneflow-react` | React binding |
| `laneflow-vue` | Vue binding |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests and how design decisions are recorded.

## License

[MIT](LICENSE)
