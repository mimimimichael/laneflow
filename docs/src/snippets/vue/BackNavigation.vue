<script setup lang="ts">
import { type FlowAnchor, LaneFlow, type LaneFlowExposed } from '@laneflow/vue'
import { onBeforeUnmount, useTemplateRef } from 'vue'

interface Product {
  sku: string
  name: string
  ratio: number
}

defineProps<{ products: Product[] }>()
const flow = useTemplateRef<LaneFlowExposed>('flow')
// Read once: initial-anchor is used when the component mounts.
const anchor = (history.state as { anchor?: FlowAnchor } | null)?.anchor

onBeforeUnmount(() => {
  history.replaceState({ ...history.state, anchor: flow.value?.getAnchor() }, '')
})
</script>

<template>
  <div style="position: relative; height: 600px">
    <LaneFlow
      ref="flow"
      :initial-anchor="anchor"
      :items="products"
      :get-key="(product: Product) => product.sku"
      :get-aspect-ratio="(product: Product) => product.ratio"
    >
      <template #default="{ item }: { item: Product }">
        <a :href="`/p/${item.sku}`">{{ item.name }}</a>
      </template>
    </LaneFlow>
  </div>
</template>
