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
