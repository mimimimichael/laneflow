<script lang="ts">
import { LaneFlow } from '@laneflow/svelte'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

let {
  products,
  exhausted,
  loadMore,
}: { products: Product[]; exhausted: boolean; loadMore: () => Promise<void> } = $props()
</script>

<!-- The flow fills its nearest positioned parent and scrolls inside it. -->
<div style="position: relative; height: 600px">
  <LaneFlow
    label="Products"
    items={products}
    getKey={(product) => product.sku}
    getAspectRatio={(product) => product.width / product.height}
    getExtra={() => 56}
    lanes={{ 0: 2, 640: 3, 960: 4 }}
    gap={12}
    {exhausted}
    onEndReached={loadMore}
  >
    {#snippet item(product)}
      <a href={`/p/${product.sku}`}>{product.name}</a>
    {/snippet}
  </LaneFlow>
</div>
