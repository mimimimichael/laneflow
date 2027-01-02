import { LaneFlow, type LaneFlowHandle } from '@laneflow/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

interface Product {
  id: string
  name: string
  category: string
  price: number
  image: string
  ratio: number
}

type Order = 'featured' | 'cheapest' | 'dearest'

interface Choice {
  category: string
  sort: Order
}

const orders: Record<Order, (a: Product, b: Product) => number> = {
  featured: () => 0,
  cheapest: (a, b) => a.price - b.price,
  dearest: (a, b) => b.price - a.price,
}

const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

/** The scroller of the flow inside its positioned container. */
function scroller(container: HTMLElement): HTMLElement {
  return (
    container.querySelector<HTMLElement>('[data-laneflow-content]')?.parentElement ??
    container.querySelector<HTMLElement>(':scope > div') ??
    container
  )
}

function cellsOf(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[data-laneflow-slot]')]
}

function slotOf(cell: HTMLElement): number {
  return Number(cell.dataset.laneflowSlot)
}

function select(products: readonly Product[], choice: Choice): Product[] {
  return products
    .filter((product) => !choice.category || product.category === choice.category)
    .sort(orders[choice.sort])
}

/** A catalog that a form filters and sorts; products glide to their new places. */
export function FilterAndSort({ products }: { products: readonly Product[] }) {
  const flowRef = useRef<LaneFlowHandle>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pending = useRef<Map<string, DOMRect> | null>(null)
  const [choice, setChoice] = useState<Choice>({ category: '', sort: 'featured' })
  const items = useMemo(() => select(products, choice), [products, choice])

  function apply(category: string, sort: Order): void {
    if (category === choice.category && sort === choice.sort) return
    const container = containerRef.current
    const before = new Map<string, DOMRect>()
    if (container) {
      for (const cell of cellsOf(container)) {
        const product = items[slotOf(cell)]
        if (product) before.set(product.id, cell.getBoundingClientRect())
      }
    }
    pending.current = before
    setChoice({ category, sort })
  }

  useClientLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const root = scroller(container)
    root.id = 'products'

    const before = pending.current
    if (!before) return
    pending.current = null

    // A filter or a new order is just a new array. laneflow renders it at once.
    flowRef.current?.scrollTo({ index: 0 })
    root.scrollTop = 0 // the padding above the first item, too

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timing = { duration: 380, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
    for (const cell of cellsOf(container)) {
      const product = items[slotOf(cell)]
      if (!product) continue
      const from = before.get(product.id)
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

  return (
    <>
      <form id="filters">
        <fieldset>
          <legend>Category</legend>
          <label>
            <input
              type="radio"
              name="category"
              value=""
              checked={choice.category === ''}
              onChange={() => apply('', choice.sort)}
            />
            All
          </label>
          <label>
            <input
              type="radio"
              name="category"
              value="Sound"
              checked={choice.category === 'Sound'}
              onChange={() => apply('Sound', choice.sort)}
            />
            Sound
          </label>
          <label>
            <input
              type="radio"
              name="category"
              value="Home"
              checked={choice.category === 'Home'}
              onChange={() => apply('Home', choice.sort)}
            />
            Home
          </label>
          <label>
            <input
              type="radio"
              name="category"
              value="Robots"
              checked={choice.category === 'Robots'}
              onChange={() => apply('Robots', choice.sort)}
            />
            Robots
          </label>
          <label>
            <input
              type="radio"
              name="category"
              value="Gadgets"
              checked={choice.category === 'Gadgets'}
              onChange={() => apply('Gadgets', choice.sort)}
            />
            Gadgets
          </label>
        </fieldset>
        <label>
          Sort by{' '}
          <select
            name="sort"
            value={choice.sort}
            onChange={(event) => apply(choice.category, event.target.value as Order)}
          >
            <option value="featured">Featured</option>
            <option value="cheapest">Price: low to high</option>
            <option value="dearest">Price: high to low</option>
          </select>
        </label>
        <output name="count">{`${items.length} products`}</output>
      </form>
      <div className="shop" ref={containerRef}>
        <LaneFlow
          ref={flowRef}
          label="Catalog"
          items={items}
          exhausted
          getKey={(product) => product.id}
          getAspectRatio={(product) => product.ratio}
          getExtra={(_product, _index, { rem }) => 3.75 * rem}
          getLabel={(product) => product.name}
          lanes={{ 0: 2, 560: 3, 840: 4 }}
          gap={14}
          padding={14}
        >
          {(product) => (
            <div className="tile">
              <img src={product.image} alt="" />
              <span className="name">{product.name}</span>
              <span className="price">€{product.price}</span>
            </div>
          )}
        </LaneFlow>
      </div>
    </>
  )
}
