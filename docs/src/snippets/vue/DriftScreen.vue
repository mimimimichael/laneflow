<script setup lang="ts">
import { LaneFlow, type LaneFlowExposed } from '@laneflow/vue'
import { ref, useTemplateRef } from 'vue'

interface Slide {
  id: string
  src: string
  width: number
  height: number
}

defineProps<{ slides: Slide[] }>()
const flow = useTemplateRef<LaneFlowExposed>('flow')
const paused = ref(false)

function toggle() {
  if (paused.value) flow.value?.resume()
  else flow.value?.pause()
  paused.value = !paused.value
}
</script>

<template>
  <!-- Before the flow, so keyboard users reach it first (WCAG 2.2.2). -->
  <button type="button" @click="toggle">{{ paused ? 'Resume motion' : 'Pause motion' }}</button>
  <div style="position: relative; height: 80vh">
    <LaneFlow
      ref="flow"
      label="New arrivals"
      :items="slides"
      exhausted
      loop
      :get-key="(slide: Slide) => slide.id"
      :get-aspect-ratio="(slide: Slide) => slide.width / slide.height"
      :lanes="4"
      :drift="{ speed: 40, lanes: [1, -1], idle: 3000, pauseControl: 'custom' }"
    >
      <template #default="{ item }: { item: Slide }">
        <img :src="item.src" alt="" :width="item.width" :height="item.height" />
      </template>
    </LaneFlow>
  </div>
</template>
