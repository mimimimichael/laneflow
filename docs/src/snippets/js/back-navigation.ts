import { createLaneFlow, type FlowAnchor } from '@laneflow/core'

interface Product {
  sku: string
  name: string
  ratio: number
}

declare const products: Product[]

const root = document.querySelector<HTMLElement>('#products')
if (!root) throw new Error('#products is missing')

const saved = sessionStorage.getItem('catalog-anchor')

const flow = createLaneFlow(root, {
  items: products,
  getKey: (product) => product.sku,
  getAspectRatio: (product) => product.ratio,
  render: (cell, product) => {
    cell.innerHTML = `<a href="/p/${product.sku}">${product.name}</a>`
  },
  // The same item appears at the same offset, if it is loaded again.
  initialAnchor: saved ? (JSON.parse(saved) as FlowAnchor) : undefined,
})

addEventListener('pagehide', () => {
  sessionStorage.setItem('catalog-anchor', JSON.stringify(flow.getAnchor() ?? null))
})
