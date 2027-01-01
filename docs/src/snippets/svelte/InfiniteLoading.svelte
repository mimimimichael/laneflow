<script lang="ts">
import { LaneFlow } from '@laneflow/svelte'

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

let products = $state<Product[]>([])
let cursor = $state<string | null>(null)
let exhausted = $state(false)
let failed = $state(false)

async function fetchPage(after: string | null, signal: AbortSignal): Promise<Page> {
  const response = await fetch(`/api/products?after=${after ?? ''}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as Page
}

// Fires once per reached end. While the promise runs, the feed is busy and
// asks for nothing else; if it rejects, the next scroll asks again.
async function loadMore({ signal }: { signal: AbortSignal }) {
  try {
    const page = await fetchPage(cursor, signal)
    products = [...products, ...page.items]
    cursor = page.next
    exhausted = page.next === null
    failed = false
  } catch (error) {
    if (!signal.aborted) failed = true
    throw error
  }
}
</script>

<div style="position: relative; height: 600px">
  <LaneFlow
    label="Products"
    items={products}
    getKey={(product) => product.sku}
    getAspectRatio={(product) => product.width / product.height}
    lanes={{ 0: 2, 640: 3, 960: 4 }}
    {exhausted}
    onEndReached={loadMore}
  >
    {#snippet item(product)}
      <a href={`/p/${product.sku}`}>{product.name}</a>
    {/snippet}
  </LaneFlow>
  {#if failed}
    <p role="status">Could not load more products. Scroll to try again.</p>
  {/if}
</div>
