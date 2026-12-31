<script setup lang="ts">
import { LaneFlow } from '@laneflow/vue'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

defineProps<{ products: Product[]; exhausted: boolean }>()
const emit = defineEmits<{ more: [] }>()
</script>

<template>
  <!-- The flow fills its nearest positioned parent and scrolls inside it. -->
  <div style="position: relative; height: 600px">
    <LaneFlow
      label="Products"
      :items="products"
      :get-key="(product: Product) => product.sku"
      :get-aspect-ratio="(product: Product) => product.width / product.height"
      :get-extra="() => 56"
      :lanes="{ 0: 2, 640: 3, 960: 4 }"
      :gap="12"
      :exhausted="exhausted"
      @end-reached="emit('more')"
    >
      <template #default="{ item }: { item: Product }">
        <a :href="`/p/${item.sku}`">{{ item.name }}</a>
      </template>
    </LaneFlow>
  </div>
</template>
