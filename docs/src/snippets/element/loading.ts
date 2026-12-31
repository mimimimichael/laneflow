import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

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

defineLaneFlow()
const flow = document.querySelector('lane-flow') as LaneFlowElement<Product>
let cursor: string | null = null

async function fetchPage(after: string | null, signal: AbortSignal): Promise<Page> {
  const response = await fetch(`/api/products?after=${after ?? ''}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as Page
}

flow.items = []
flow.getKey = (product) => product.sku
flow.getAspectRatio = (product) => product.width / product.height
flow.render = (cell, product) => {
  cell.textContent = product.name
}

// Fires once per reached end. While the promise handed to waitUntil runs,
// the feed is busy and asks for nothing else; if it rejects, the next scroll asks again.
flow.addEventListener('laneflow-end-reached', (event) => {
  const { signal, waitUntil } = event.detail
  waitUntil(
    fetchPage(cursor, signal).then((page) => {
      flow.items = [...(flow.items ?? []), ...page.items]
      cursor = page.next
      flow.exhausted = page.next === null
    }),
  )
})
