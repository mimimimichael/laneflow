<script setup lang="ts">
import { bpmToSpeed } from '@laneflow/core'
import { LaneFlow } from '@laneflow/vue'
import { computed } from 'vue'

interface Slide {
  id: string
  ratio: number
  src: string
}

// `bpm` comes from your player: a number per track, tap tempo or an audio analysis.
const props = defineProps<{ slides: Slide[]; bpm: number }>()

const PIXELS_PER_BEAT = 240

// A new tempo changes the speed at once; the lanes keep their place.
const drift = computed(() => ({
  speed: bpmToSpeed(props.bpm, PIXELS_PER_BEAT),
  lanes: [1, -1],
  pauseControl: 'none' as const,
}))
</script>

<template>
  <LaneFlow
    :items="props.slides"
    :get-key="(slide) => slide.id"
    :get-aspect-ratio="(slide) => slide.ratio"
    :lanes="4"
    loop
    exhausted
    :drift="drift"
  >
    <template #default="{ item }">
      <img :src="item.src" alt="" />
    </template>
  </LaneFlow>
</template>
