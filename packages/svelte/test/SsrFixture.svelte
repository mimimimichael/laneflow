<script lang="ts">
import LaneFlow from '../src/LaneFlow.svelte'

interface Product {
  id: number
  ratio: number
}

let {
  products,
  lanes = 4,
  gap = 10,
  serverCount = 12,
  extra,
  label,
}: {
  products: Product[]
  lanes?: number | Record<number, number>
  gap?: number
  serverCount?: number
  extra?: number
  label?: string
} = $props()
</script>

<div style="position:relative;width:800px;height:600px">
  <LaneFlow
    items={products}
    getKey={(product) => product.id}
    getAspectRatio={(product) => product.ratio}
    getExtra={extra === undefined ? undefined : () => extra}
    {lanes}
    {gap}
    {serverCount}
    {label}
    overscan={0}
  >
    {#snippet item(product, info)}
      <span data-id={product.id} data-lane={info.lane} data-width={info.width}>{product.id}</span>
    {/snippet}
  </LaneFlow>
</div>
