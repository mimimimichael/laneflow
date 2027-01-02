<script setup lang="ts">
import { LaneFlow, type LaneFlowExposed } from '@laneflow/vue'
import { nextTick, onMounted, ref, useTemplateRef } from 'vue'

interface Product {
  id: string
  name: string
  category: string
  price: number
  image: string
  ratio: number
}

const props = defineProps<{ products: readonly Product[] }>()

const orders: Record<string, (a: Product, b: Product) => number> = {
  featured: () => 0,
  cheapest: (a, b) => a.price - b.price,
  dearest: (a, b) => b.price - a.price,
}

const form = useTemplateRef<HTMLFormElement>('form')
const shop = useTemplateRef<HTMLElement>('shop')
const flow = useTemplateRef<LaneFlowExposed>('flow')
const items = ref<Product[]>([...props.products])

const getKey = (product: Product) => product.id
const getAspectRatio = (product: Product) => product.ratio
const getExtra = (_product: Product, _index: number, { rem }: { rem: number }) => 3.75 * rem
const getLabel = (product: Product) => product.name
const lanes = { 0: 2, 560: 3, 840: 4 }

function selection(): Product[] {
  const data = form.value ? new FormData(form.value) : new FormData()
  const category = data.get('category')
  const found = props.products
    .filter((product) => !category || product.category === category)
    .sort(orders[String(data.get('sort'))] ?? (() => 0))
  const count = form.value?.elements.namedItem('count')
  if (count instanceof HTMLOutputElement) count.value = `${found.length} products`
  return found
}

function root(): HTMLElement | undefined {
  return shop.value?.querySelector<HTMLElement>(':scope > div') ?? undefined
}

function cells(): HTMLElement[] {
  const element = root()
  return element ? [...element.querySelectorAll<HTMLElement>('[data-laneflow-slot]')] : []
}

function idOf(cell: HTMLElement): string | undefined {
  return cell.querySelector<HTMLElement>('[data-id]')?.dataset.id
}

async function apply(): Promise<void> {
  const before = new Map<string | undefined, DOMRect>()
  for (const cell of cells()) before.set(idOf(cell), cell.getBoundingClientRect())

  // A filter or a new order is just a new array. laneflow renders it at once.
  items.value = selection()
  await nextTick()
  await nextTick()
  flow.value?.scrollTo({ index: 0 })
  const element = root()
  if (element) element.scrollTop = 0 // the padding above the first item, too

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const timing = { duration: 380, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
  for (const cell of cells()) {
    const from = before.get(idOf(cell))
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

onMounted(() => {
  const element = root()
  if (element) element.id = 'products'
  selection()
})
</script>

<template>
  <form id="filters" ref="form" @change="apply">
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
    <output name="count"></output>
  </form>
  <div ref="shop" class="shop">
    <LaneFlow
      ref="flow"
      label="Catalog"
      :items="items"
      exhausted
      :get-key="getKey"
      :get-aspect-ratio="getAspectRatio"
      :get-extra="getExtra"
      :get-label="getLabel"
      :lanes="lanes"
      :gap="14"
      :padding="14"
    >
      <template #default="{ item: product }: { item: Product }">
        <div class="tile" :data-id="product.id">
          <img :src="product.image" alt="" />
          <span class="name">{{ product.name }}</span>
          <span class="price">€{{ product.price }}</span>
        </div>
      </template>
    </LaneFlow>
  </div>
</template>
