<script setup lang="ts">
import { LaneFlow, type LaneFlowExposed } from '@laneflow/vue'
import { onMounted, ref, useTemplateRef } from 'vue'

interface Brand {
  name: string
  image: string
  width: number
  height: number
}

defineProps<{ brands: readonly Brand[] }>()

const flow = useTemplateRef<LaneFlowExposed>('flow')
const marquee = useTemplateRef<HTMLElement>('marquee')
const paused = ref(false)

const getKey = (brand: Brand) => brand.name
const getAspectRatio = (brand: Brand) => brand.width / brand.height
const getLabel = (brand: Brand) => brand.name
// Rows at different speeds; a negative factor runs the other way.
const drift = { speed: 45, lanes: [1, -0.7], idle: 1000, pauseControl: 'custom' as const }

function toggle(): void {
  if (paused.value) flow.value?.resume()
  else flow.value?.pause()
  paused.value = !paused.value
}

onMounted(() => {
  const root = marquee.value?.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'brands'
})
</script>

<template>
  <div class="marquee-controls">
    <button type="button" @click="toggle">{{ paused ? 'Resume motion' : 'Pause motion' }}</button>
  </div>
  <div ref="marquee" class="marquee">
    <LaneFlow
      ref="flow"
      label="Brands"
      :items="brands"
      :get-key="getKey"
      :get-aspect-ratio="getAspectRatio"
      :get-label="getLabel"
      direction="horizontal"
      :lanes="2"
      :gap="40"
      :padding="16"
      exhausted
      loop
      :drift="drift"
    >
      <template #default="{ item: brand }: { item: Brand }">
        <img class="logo" :src="brand.image" :alt="brand.name" />
      </template>
    </LaneFlow>
  </div>
</template>
