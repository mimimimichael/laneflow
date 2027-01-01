<script lang="ts">
import { type FlowAnchor, LaneFlow, type LaneFlowHandle } from '@laneflow/svelte'
import { onDestroy } from 'svelte'

interface Product {
  sku: string
  name: string
  ratio: number
}

let { products }: { products: Product[] } = $props()
let flow: LaneFlowHandle | undefined = $state()
// Read once: initialAnchor is used when the component mounts.
const anchor = (history.state as { anchor?: FlowAnchor } | null)?.anchor

onDestroy(() => {
  history.replaceState({ ...history.state, anchor: flow?.getAnchor() }, '')
})
</script>

<div style="position: relative; height: 600px">
  <LaneFlow
    bind:this={flow}
    initialAnchor={anchor}
    items={products}
    getKey={(product) => product.sku}
    getAspectRatio={(product) => product.ratio}
  >
    {#snippet item(product)}
      <a href={`/p/${product.sku}`}>{product.name}</a>
    {/snippet}
  </LaneFlow>
</div>
