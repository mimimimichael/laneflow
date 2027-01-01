<p align="center">
  <a href="https://mimimimichael.github.io/laneflow/demos/">
    <img src=".github/assets/hero.svg" width="100%" alt="Six lanes of product cards, drifting up and down in opposite directions">
  </a>
</p>

<h1 align="center">laneflow</h1>

<p align="center">
  Endless, drifting, virtualized lanes for storefronts and screens.<br>
  For React, Vue, Svelte, plain JavaScript and as a web component.
</p>

<p align="center">
  <a href="https://github.com/mimimimichael/laneflow/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mimimimichael/laneflow/ci.yml?branch=main&label=CI" alt="CI status"></a>
  <a href="https://www.npmjs.com/package/@laneflow/core"><img src="https://img.shields.io/npm/v/@laneflow/core?label=npm" alt="Version on npm"></a>
  <a href="https://mimimimichael.github.io/laneflow/performance/"><img src="https://img.shields.io/badge/min%2Bgzip-%3C%2015%20kB-blue" alt="Less than 15 kB, minified and gzipped"></a>
  <a href="https://mimimimichael.github.io/laneflow/js/api/"><img src="https://img.shields.io/badge/types-included-blue" alt="TypeScript types included"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mimimimichael/laneflow" alt="MIT license"></a>
</p>

<p align="center">
  <b><a href="https://mimimimichael.github.io/laneflow/">Documentation</a></b> ·
  <b><a href="https://mimimimichael.github.io/laneflow/demos/">Live demos</a></b> ·
  <b><a href="https://mimimimichael.github.io/laneflow/concepts/">Concepts</a></b>
</p>

laneflow is a masonry layout that never ends. Items keep their aspect ratio and fill the lanes, more load while people scroll, and once the catalog runs out it repeats without a seam. On unattended screens, the lanes drift on their own, even in opposite directions. Only what is visible exists in the DOM, so a frame with 100,000 products costs about as much as one with 1,000.

## Install

```sh
npm install @laneflow/react   # React 18 and 19
npm install @laneflow/vue     # Vue 3.5 and later
npm install @laneflow/svelte  # Svelte 5
npm install @laneflow/core    # plain JavaScript and the <lane-flow> element
```

## Quick start

The flow fills its nearest positioned parent and scrolls inside it, so give that parent a height.

<!-- snippet: docs/src/snippets/react/quick-start.tsx -->
```tsx
import { LaneFlow } from '@laneflow/react'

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

<details>
<summary><b>Vue</b></summary>

<!-- snippet: docs/src/snippets/vue/QuickStart.vue -->
```vue
<script setup lang="ts">
import { LaneFlow } from '@laneflow/vue'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

defineProps<{ products: Product[]; exhausted: boolean }>()
const emit = defineEmits<{ more: [] }>()
</script>

<template>
  <!-- The flow fills its nearest positioned parent and scrolls inside it. -->
  <div style="position: relative; height: 600px">
    <LaneFlow
      label="Products"
      :items="products"
      :get-key="(product: Product) => product.sku"
      :get-aspect-ratio="(product: Product) => product.width / product.height"
      :get-extra="() => 56"
      :lanes="{ 0: 2, 640: 3, 960: 4 }"
      :gap="12"
      :exhausted="exhausted"
      @end-reached="emit('more')"
    >
      <template #default="{ item }: { item: Product }">
        <a :href="`/p/${item.sku}`">{{ item.name }}</a>
      </template>
    </LaneFlow>
  </div>
</template>
```

</details>

<details>
<summary><b>Svelte</b></summary>

<!-- snippet: docs/src/snippets/svelte/QuickStart.svelte -->
```svelte
<script lang="ts">
import { LaneFlow } from '@laneflow/svelte'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

let {
  products,
  exhausted,
  loadMore,
}: { products: Product[]; exhausted: boolean; loadMore: () => Promise<void> } = $props()
</script>

<!-- The flow fills its nearest positioned parent and scrolls inside it. -->
<div style="position: relative; height: 600px">
  <LaneFlow
    label="Products"
    items={products}
    getKey={(product) => product.sku}
    getAspectRatio={(product) => product.width / product.height}
    getExtra={() => 56}
    lanes={{ 0: 2, 640: 3, 960: 4 }}
    gap={12}
    {exhausted}
    onEndReached={loadMore}
  >
    {#snippet item(product)}
      <a href={`/p/${product.sku}`}>{product.name}</a>
    {/snippet}
  </LaneFlow>
</div>
```

</details>

<details>
<summary><b>Plain JavaScript</b></summary>

<!-- snippet: docs/src/snippets/js/quick-start.ts -->
```ts
import { createLaneFlow } from '@laneflow/core'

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

</details>

<details>
<summary><b>Web component</b></summary>

<!-- snippet: docs/src/snippets/element/quick-start.ts -->
```ts
import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

declare const products: Product[]
declare function loadMore(): Promise<void>

defineLaneFlow() // registers <lane-flow>

// In the page: <div style="position: relative; height: 600px">
//   <lane-flow label="Products" lanes="0:2 640:3 960:4" gap="12"></lane-flow>
// </div>
const flow = document.querySelector('lane-flow') as LaneFlowElement<Product>

flow.items = products
flow.getKey = (product) => product.sku
flow.getAspectRatio = (product) => product.width / product.height
flow.getExtra = () => 56 // a caption below each image, in pixels
flow.render = (cell, product) => {
  cell.textContent = product.name
}
flow.addEventListener('laneflow-end-reached', (event) => {
  event.detail.waitUntil(loadMore())
})
```

</details>

To let the lanes drift and loop, add `loop` and `drift={{ speed: 40, lanes: [1, -1] }}`. [Drift](https://mimimimichael.github.io/laneflow/drift/) explains the options.

## Features

- **Keeps every format**: items are sized by their aspect ratio, plus a fixed extra such as a caption.
- **Vertical, horizontal and responsive**: the lane count follows breakpoints, measured on the flow itself.
- **Virtualized and endless**: infinite loading, seamless looping, and flat memory over days of drift.
- **Drifts on its own**: every lane at its own speed and in its own direction. Drift pauses while people interact and respects reduced motion.
- **Renders on the server**: the first items are in the HTML, positioned by CSS for every lane count, and taken over without a layout shift.
- **Accessible**: a feed of articles with keyboard navigation and a pause control, tested with axe in three browser engines.
- **Small and fast**: no runtime dependencies, and [size and performance budgets](https://mimimimichael.github.io/laneflow/performance/) that every change has to meet.

## Demos

Each demo is live and comes with its complete code.

| Demo | Shows |
| --- | --- |
| [Product details](https://mimimimichael.github.io/laneflow/demos/product-details/) | A card that opens on click |
| [Filter and sort](https://mimimimichael.github.io/laneflow/demos/filter-and-sort/) | Items that move to their new places |
| [Gallery](https://mimimimichael.github.io/laneflow/demos/gallery/) | Pictures with a lightbox |
| [Mixed feed](https://mimimimichael.github.io/laneflow/demos/mixed-feed/) | Products, quotes and running deals in one flow |
| [Logo marquee](https://mimimimichael.github.io/laneflow/demos/marquee/) | Horizontal rows running in opposite directions |
| [Shop window](https://mimimimichael.github.io/laneflow/demos/shop-window/) | A touch screen that drifts until someone uses it |

## Documentation

| | Quick start | Guide | API |
| --- | --- | --- | --- |
| **React** | [Quick start](https://mimimimichael.github.io/laneflow/react/) | [Guide](https://mimimimichael.github.io/laneflow/react/guide/) | [API reference](https://mimimimichael.github.io/laneflow/react/api/) |
| **Vue** | [Quick start](https://mimimimichael.github.io/laneflow/vue/) | [Guide](https://mimimimichael.github.io/laneflow/vue/guide/) | [API reference](https://mimimimichael.github.io/laneflow/vue/api/) |
| **Svelte** | [Quick start](https://mimimimichael.github.io/laneflow/svelte/) | [Guide](https://mimimimichael.github.io/laneflow/svelte/guide/) | [API reference](https://mimimimichael.github.io/laneflow/svelte/api/) |
| **Plain JavaScript** | [Quick start](https://mimimimichael.github.io/laneflow/js/) | [Guide](https://mimimimichael.github.io/laneflow/js/guide/) | [API reference](https://mimimimichael.github.io/laneflow/js/api/) |
| **Web component** | [Quick start](https://mimimimichael.github.io/laneflow/web-component/) | [Guide](https://mimimimichael.github.io/laneflow/web-component/guide/) | [API reference](https://mimimimichael.github.io/laneflow/web-component/api/) |

Working with a coding agent? Point it to [llms.txt](https://mimimimichael.github.io/laneflow/llms.txt), or to the Markdown docs that ship inside each package. See [Docs for AI agents](https://mimimimichael.github.io/laneflow/agents/).

## Packages

| Package | Contents |
| --- | --- |
| [`@laneflow/react`](packages/react) | React component |
| [`@laneflow/vue`](packages/vue) | Vue component |
| [`@laneflow/svelte`](packages/svelte) | Svelte component |
| [`@laneflow/core`](packages/core) | Layout engine and DOM runtime |
| `@laneflow/core/element` | The `<lane-flow>` custom element |
| `@laneflow/core/server` | Server rendering |
| `@laneflow/core/debug` | Debug overlay |

## Status

laneflow is in development. Versions stay at 0.x until the 1.0 release, and a minor version can contain breaking changes.

It is the successor of [react-lanelayout](https://github.com/mimimimichael/react-lanelayout). If you use that, see [Migrating from react-lanelayout](https://mimimimichael.github.io/laneflow/migration/).

## Contributing

Bug reports and ideas are welcome in the [issues](https://github.com/mimimimichael/laneflow/issues). [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests and how design decisions are recorded.

## License

[MIT](LICENSE)
