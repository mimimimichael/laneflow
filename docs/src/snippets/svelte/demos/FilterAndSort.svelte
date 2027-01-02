<script lang="ts">
import { LaneFlow, type LaneFlowHandle } from '@laneflow/svelte'
import { tick, untrack } from 'svelte'

interface Product {
  id: string
  name: string
  category: string
  price: number
  image: string
  ratio: number
}

type Sort = 'featured' | 'cheapest' | 'dearest'

const orders: Record<Sort, (a: Product, b: Product) => number> = {
  featured: () => 0,
  cheapest: (a, b) => a.price - b.price,
  dearest: (a, b) => b.price - a.price,
}

function sortOf(value: FormDataEntryValue | null): Sort {
  return value === 'cheapest' || value === 'dearest' ? value : 'featured'
}

let { products }: { products: readonly Product[] } = $props()

let frame: HTMLDivElement | undefined = $state()
let form: HTMLFormElement | undefined = $state()
let flow: LaneFlowHandle | undefined = $state()
let items = $state(untrack(() => [...products].sort(orders.featured)))
let run = 0

function selection(source: HTMLFormElement): Product[] {
  const data = new FormData(source)
  const category = data.get('category')
  return products
    .filter((product) => !category || product.category === category)
    .sort(orders[sortOf(data.get('sort'))])
}

function cells(): HTMLElement[] {
  return [...(frame?.querySelectorAll<HTMLElement>('[data-id]') ?? [])]
}

function setCellId(id: string) {
  return (node: Element) => {
    const cell = node.closest<HTMLElement>('[data-laneflow-slot]')
    if (cell) cell.dataset.id = id
    return () => {
      if (cell) delete cell.dataset.id
    }
  }
}

async function apply(): Promise<void> {
  if (!form) return
  const before = new Map<string | undefined, DOMRect>()
  for (const cell of cells()) before.set(cell.dataset.id, cell.getBoundingClientRect())

  const next = selection(form)
  const current = ++run
  // A filter or a new order is just a new array. laneflow renders it at once.
  items = next
  await tick()
  if (current !== run) return
  flow?.scrollTo({ index: 0 })
  const root = frame?.querySelector<HTMLElement>(':scope > div')
  if (root) root.scrollTop = 0 // the padding above the first item, too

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
}

$effect(() => {
  const element = frame
  if (!element) return
  const root = element.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'products'
})
</script>

<form id="filters" bind:this={form} onchange={apply}>
  <fieldset>
    <legend>Category</legend>
    <label><input type="radio" name="category" value="" checked /> All</label>
    <label><input type="radio" name="category" value="Sound" /> Sound</label>
    <label><input type="radio" name="category" value="Home" /> Home</label>
    <label><input type="radio" name="category" value="Robots" /> Robots</label>
    <label><input type="radio" name="category" value="Gadgets" /> Gadgets</label>
  </fieldset>
  <label>
    Sort by
    <select name="sort">
      <option value="featured">Featured</option>
      <option value="cheapest">Price: low to high</option>
      <option value="dearest">Price: high to low</option>
    </select>
  </label>
  <output name="count">{items.length} products</output>
</form>
<div class="shop" bind:this={frame}>
  <LaneFlow
    bind:this={flow}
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
    {#snippet item(product)}
      <div class="tile" {@attach setCellId(product.id)}>
        <img src={product.image} alt="" />
        <span class="name">{product.name}</span>
        <span class="price">€{product.price}</span>
      </div>
    {/snippet}
  </LaneFlow>
</div>
