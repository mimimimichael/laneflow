import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Product {
  id: string
  name: string
  category: string
  price: number
  image: string
  ratio: number
}

const orders: Record<string, (a: Product, b: Product) => number> = {
  featured: () => 0,
  cheapest: (a, b) => a.price - b.price,
  dearest: (a, b) => b.price - a.price,
}

/** A catalog that a form filters and sorts; products glide to their new places. */
export function filterAndSort(root: HTMLElement, products: readonly Product[]): () => void {
  defineLaneFlow()
  const flow = root.querySelector('lane-flow') as LaneFlowElement<Product>
  const form = root.querySelector('#filters') as HTMLFormElement

  function selection(): Product[] {
    const data = new FormData(form)
    const category = data.get('category')
    const found = products
      .filter((product) => !category || product.category === category)
      .sort(orders[String(data.get('sort'))])
    const count = form.elements.namedItem('count') as HTMLOutputElement
    count.value = `${found.length} products`
    return found
  }

  flow.items = selection()
  flow.getKey = (product) => product.id
  flow.getAspectRatio = (product) => product.ratio
  flow.getExtra = (_product, _index, { rem }) => 3.75 * rem
  flow.getLabel = (product) => product.name
  flow.render = (cell, product) => {
    cell.dataset.id = product.id
    cell.innerHTML = `
      <div class="tile">
        <img src="${product.image}" alt="" />
        <span class="name">${product.name}</span>
        <span class="price">€${product.price}</span>
      </div>`
  }

  const cells = () => flow.querySelectorAll<HTMLElement>('[data-id]')

  function apply(): void {
    const before = new Map<string | undefined, DOMRect>()
    for (const cell of cells()) before.set(cell.dataset.id, cell.getBoundingClientRect())

    // A filter or a new order is just a new array. The element applies the new
    // items in a microtask, so read the new places once they are in.
    flow.items = selection()
    queueMicrotask(() => {
      flow.scrollToItem({ index: 0 })
      flow.scrollTop = 0 // the padding above the first item, too

      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const timing = { duration: 380, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
      for (const cell of cells()) {
        const from = before.get(cell.dataset.id)
        if (from) {
          // laneflow positions cells with `transform`, so `translate` is free to use.
          const to = cell.getBoundingClientRect()
          const start = `${from.left - to.left}px ${from.top - to.top}px`
          cell.animate({ translate: [start, '0 0'] }, timing)
        } else {
          cell.animate({ opacity: [0, 1], scale: [0.92, 1] }, timing)
        }
      }
    })
  }

  const controller = new AbortController()
  form.addEventListener('change', apply, { signal: controller.signal })
  return () => {
    controller.abort()
  }
}
