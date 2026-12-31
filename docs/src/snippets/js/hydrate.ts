import { createLaneFlow } from '@laneflow/core'
import { layoutOptions } from './server.ts'

interface Product {
  sku: string
  name: string
  ratio: number
}

declare const products: Product[]
declare function track(event: MouseEvent): void

const root = document.querySelector<HTMLElement>('[data-laneflow="catalog"]')
if (!root) throw new Error('the server-rendered flow is missing')

createLaneFlow(root, {
  ...layoutOptions,
  label: 'Products',
  items: products,
  render: (cell, product, info) => {
    // Server markup is already there: attach behavior only.
    if (!info.hydrating) {
      cell.innerHTML = `<a href="/p/${product.sku}"></a>`
      ;(cell.firstChild as HTMLElement).textContent = product.name
    }
    cell.querySelector('a')?.addEventListener('click', track)
  },
})
