<script lang="ts">
import { bpmToSpeed } from '@laneflow/core'
import { LaneFlow } from '@laneflow/svelte'

interface Slide {
  id: string
  ratio: number
  src: string
}

// `bpm` comes from your player: a number per track, tap tempo or an audio analysis.
let { slides, bpm }: { slides: Slide[]; bpm: number } = $props()

const PIXELS_PER_BEAT = 240

// A new tempo changes the speed at once; the lanes keep their place.
const drift = $derived({
  speed: bpmToSpeed(bpm, PIXELS_PER_BEAT),
  lanes: [1, -1],
  pauseControl: 'none' as const,
})
</script>

<LaneFlow
  items={slides}
  getKey={(slide) => slide.id}
  getAspectRatio={(slide) => slide.ratio}
  lanes={4}
  loop
  exhausted
  {drift}
>
  {#snippet item(slide)}
    <img src={slide.src} alt="" />
  {/snippet}
</LaneFlow>
