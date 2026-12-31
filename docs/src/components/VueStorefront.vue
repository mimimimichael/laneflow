<script setup lang="ts">
import 'laneflow-example-vanilla/demo.css'
import { LaneFlow } from '@laneflow/vue'
import { fetchPage } from 'laneflow-example-vanilla/demo'
import { ref } from 'vue'

type Product = ReturnType<typeof fetchPage>[number]

const products = ref<Product[]>(fetchPage(0))
const exhausted = ref(false)
const status = ref('')

async function loadMore(): Promise<void> {
  status.value = 'Loading more products…'
  await new Promise((resolve) => setTimeout(resolve, 400))
  const next = fetchPage(products.value.length)
  if (next.length === 0) {
    exhausted.value = true
    status.value = 'All products loaded.'
  } else {
    products.value = [...products.value, ...next]
    status.value = `${products.value.length} products loaded.`
  }
}
</script>

<template>
  <div class="lf-vue-demo">
    <div class="frame">
      <LaneFlow
        label="Products"
        :items="products"
        :get-key="(product: Product) => product.id"
        :get-aspect-ratio="(product: Product) => product.ratio"
        :get-extra="() => 56"
        :lanes="{ 0: 2, 640: 3, 960: 4 }"
        :gap="12"
        :padding="12"
        :server-count="12"
        :exhausted="exhausted"
        @end-reached="loadMore"
      >
        <template #default="{ item }">
          <article class="lf-tile">
            <div
              class="lf-image"
              :style="{
                background: `linear-gradient(135deg,hsl(${item.hue} 70% 55%),hsl(${item.hue + 40} 70% 40%))`,
              }"
            >
              {{ item.id + 1 }}
            </div>
            <div class="lf-caption">
              <strong>{{ item.name }}</strong>
              <span class="lf-price">{{ item.price }}</span>
            </div>
          </article>
        </template>
      </LaneFlow>
    </div>
    <p class="lf-status" aria-live="polite">{{ status }}</p>
  </div>
</template>

<style scoped>
.lf-vue-demo {
  margin-block: 1.5rem;
}
.frame {
  position: relative;
  height: 520px;
  border-radius: 12px;
  background: #ececf1;
  overflow: hidden;
}
</style>
