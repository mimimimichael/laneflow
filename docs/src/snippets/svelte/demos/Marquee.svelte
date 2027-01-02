<script lang="ts">
import { LaneFlow, type LaneFlowHandle } from '@laneflow/svelte'

interface Brand {
  name: string
  image: string
  width: number
  height: number
}

let { brands }: { brands: readonly Brand[] } = $props()

let frame: HTMLDivElement | undefined = $state()
let flow: LaneFlowHandle | undefined = $state()
let paused = $state(false)

function toggle(): void {
  if (paused) flow?.resume()
  else flow?.pause()
  paused = !paused
}

$effect(() => {
  const element = frame
  if (!element) return
  const root = element.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'brands'
})
</script>

<div class="marquee-controls">
  <button type="button" onclick={toggle}>{paused ? 'Resume motion' : 'Pause motion'}</button>
</div>
<div class="marquee" bind:this={frame}>
  <LaneFlow
    bind:this={flow}
    label="Brands"
    items={brands}
    getKey={(brand) => brand.name}
    getAspectRatio={(brand) => brand.width / brand.height}
    getLabel={(brand) => brand.name}
    direction="horizontal"
    lanes={2}
    gap={40}
    padding={16}
    exhausted
    loop
    drift={{ speed: 45, lanes: [1, -0.7], idle: 1000, pauseControl: 'custom' }}
  >
    {#snippet item(brand)}
      <img class="logo" src={brand.image} alt={brand.name} />
    {/snippet}
  </LaneFlow>
</div>
