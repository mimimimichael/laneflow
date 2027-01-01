<script lang="ts">
import { LaneFlow, type LaneFlowHandle } from '@laneflow/svelte'

interface Slide {
  id: string
  src: string
  width: number
  height: number
}

let { slides }: { slides: Slide[] } = $props()
let flow: LaneFlowHandle | undefined = $state()
let paused = $state(false)

function toggle() {
  if (paused) flow?.resume()
  else flow?.pause()
  paused = !paused
}
</script>

<!-- Before the flow, so keyboard users reach it first (WCAG 2.2.2). -->
<button type="button" onclick={toggle}>{paused ? 'Resume motion' : 'Pause motion'}</button>
<div style="position: relative; height: 80vh">
  <LaneFlow
    bind:this={flow}
    label="New arrivals"
    items={slides}
    exhausted
    loop
    getKey={(slide) => slide.id}
    getAspectRatio={(slide) => slide.width / slide.height}
    lanes={4}
    drift={{ speed: 40, lanes: [1, -1], idle: 3000, pauseControl: 'custom' }}
  >
    {#snippet item(slide)}
      <img src={slide.src} alt="" width={slide.width} height={slide.height} />
    {/snippet}
  </LaneFlow>
</div>
