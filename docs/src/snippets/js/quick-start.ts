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
