<script setup lang="ts">
import { LaneFlow } from '@laneflow/vue'

interface Product {
  sku: string
  name: string
  ratio: number
}

defineProps<{ products: Product[] }>()
</script>

<template>
  <div style="position: relative; height: 600px">
    <LaneFlow
      label="Products"
      :items="products"
      :get-key="(product: Product) => product.sku"
      :get-aspect-ratio="(product: Product) => product.ratio"
      :get-extra="() => 56"
      :lanes="{ 0: 2, 640: 3, 960: 4 }"
      :gap="12"
      :server-count="24"
      id="catalog"
    >
      <template #default="{ item }: { item: Product }">
        <a :href="`/p/${item.sku}`">{{ item.name }}</a>
      </template>
    </LaneFlow>
  </div>
</template>
