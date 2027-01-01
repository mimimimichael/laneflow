<script lang="ts">
import LaneFlow from '../src/LaneFlow.svelte'
import type { LaneFlowHandle, LaneFlowProps } from '../src/types.ts'

interface Product {
  id: number
  ratio: number
}

let {
  flowProps,
  onhandle,
  frameStyle = 'position:relative;width:800px;height:600px',
}: {
  flowProps: Record<string, unknown>
  onhandle?: (handle: LaneFlowHandle | undefined) => void
  frameStyle?: string
} = $props()

let handle: LaneFlowHandle | undefined = $state()
$effect(() => {
  onhandle?.(handle)
})
</script>

<div style={frameStyle}>
  <LaneFlow bind:this={handle} {...(flowProps as LaneFlowProps<Product>)}>
    {#snippet item(product, info)}
      <span data-id={product.id} data-lane={info.lane} data-width={info.width}>{product.id}</span>
    {/snippet}
  </LaneFlow>
</div>
