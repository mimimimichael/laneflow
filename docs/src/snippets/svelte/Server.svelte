<script lang="ts">
import { LaneFlow } from '@laneflow/svelte'

interface Product {
  sku: string
  name: string
  ratio: number
}

let { products }: { products: Product[] } = $props()
</script>

<div style="position: relative; height: 600px">
  <LaneFlow
    label="Products"
    items={products}
    getKey={(product) => product.sku}
    getAspectRatio={(product) => product.ratio}
    getExtra={() => 56}
    lanes={{ 0: 2, 640: 3, 960: 4 }}
    gap={12}
    serverCount={24}
    id="catalog"
  >
    {#snippet item(product)}
      <a href={`/p/${product.sku}`}>{product.name}</a>
    {/snippet}
  </LaneFlow>
</div>
