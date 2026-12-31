<script setup lang="ts">
import { LaneFlow } from '@laneflow/vue'
import { ref } from 'vue'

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

const products = ref<Product[]>([])
const cursor = ref<string | null>(null)
const exhausted = ref(false)
const failed = ref(false)

async function fetchPage(after: string | null, signal: AbortSignal): Promise<Page> {
  const response = await fetch(`/api/products?after=${after ?? ''}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as Page
}

// Fires once per reached end. While the promise runs, the feed is busy and
// asks for nothing else; if it rejects, the next scroll asks again.
async function loadMore({ signal }: { signal: AbortSignal }) {
  try {
    const page = await fetchPage(cursor.value, signal)
    products.value = [...products.value, ...page.items]
    cursor.value = page.next
    exhausted.value = page.next === null
    failed.value = false
  } catch (error) {
    if (!signal.aborted) failed.value = true
    throw error
  }
}
</script>

<template>
  <div style="position: relative; height: 600px">
    <LaneFlow
      label="Products"
      :items="products"
      :get-key="(product: Product) => product.sku"
      :get-aspect-ratio="(product: Product) => product.width / product.height"
      :lanes="{ 0: 2, 640: 3, 960: 4 }"
      :exhausted="exhausted"
      @end-reached="loadMore"
    >
      <template #default="{ item }: { item: Product }">
        <a :href="`/p/${item.sku}`">{{ item.name }}</a>
      </template>
    </LaneFlow>
    <p v-if="failed" role="status">Could not load more products. Scroll to try again.</p>
  </div>
</template>
