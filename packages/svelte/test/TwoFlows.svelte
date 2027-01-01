<script lang="ts">
import LaneFlow from '../src/LaneFlow.svelte'

interface Product {
  id: number
  ratio: number
}

let { products }: { products: Product[] } = $props()
</script>

<div style="position:relative;width:800px;height:300px">
  <LaneFlow
    items={products}
    getKey={(product) => product.id}
    getAspectRatio={(product) => product.ratio}
    lanes={4}
    gap={10}
    serverCount={8}
    overscan={0}
  >
    {#snippet item(product)}
      <span data-id={product.id}>{product.id}</span>
    {/snippet}
  </LaneFlow>
</div>
<div style="position:relative;width:800px;height:300px">
  <LaneFlow
    items={products}
    getKey={(product) => product.id}
    getAspectRatio={(product) => product.ratio}
    lanes={2}
    gap={10}
    serverCount={8}
    overscan={0}
  >
    {#snippet item(product)}
      <span data-id={product.id}>{product.id}</span>
    {/snippet}
  </LaneFlow>
</div>
