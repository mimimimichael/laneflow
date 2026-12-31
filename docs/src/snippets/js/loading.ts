import { createLaneFlow } from '@laneflow/core'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

interface Page {
  items: Product[]
  next: string | null
}

const root = document.querySelector<HTMLElement>('#products')
if (!root) throw new Error('#products is missing')

let products: Product[] = []
let cursor: string | null = null

async function fetchPage(after: string | null, signal: AbortSignal): Promise<Page> {
  const response = await fetch(`/api/products?after=${after ?? ''}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as Page
}

const flow = createLaneFlow(root, {
  label: 'Products',
  items: products,
  getKey: (product) => product.sku,
  getAspectRatio: (product) => product.width / product.height,
  lanes: { 0: 2, 640: 3, 960: 4 },
  render: (cell, product) => {
    cell.textContent = product.name
  },
  // Fires once per reached end. While the promise runs, the feed is busy and
  // asks for nothing else; if it rejects, the next scroll asks again.
  async onEndReached({ signal }) {
    const page = await fetchPage(cursor, signal)
    products = [...products, ...page.items]
    cursor = page.next
    flow.update({ items: products, exhausted: page.next === null })
  },
})
