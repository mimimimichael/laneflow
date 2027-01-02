import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'
import { layoutOptions } from './server.ts'

interface Product {
  sku: string
  name: string
  ratio: number
}

declare const products: Product[]
declare function track(event: MouseEvent): void

defineLaneFlow()

// The server rendered <lane-flow data-laneflow="catalog"> with its first items.
const flow = document.querySelector('lane-flow') as LaneFlowElement<Product>

flow.items = products
flow.getKey = layoutOptions.getKey
flow.getAspectRatio = layoutOptions.getAspectRatio
flow.getExtra = layoutOptions.getExtra
flow.lanes = layoutOptions.lanes
flow.gap = layoutOptions.gap
flow.label = 'Products'
flow.render = (cell, product, info) => {
  // Server markup is already there: attach behavior only.
  if (!info.hydrating) {
    cell.innerHTML = `<a href="/p/${product.sku}"></a>`
    ;(cell.firstChild as HTMLElement).textContent = product.name
  }
  cell.querySelector('a')?.addEventListener('click', track)
}
