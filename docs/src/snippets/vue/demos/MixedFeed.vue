<script setup lang="ts">
import { LaneFlow } from '@laneflow/vue'
import { computed, defineComponent, h, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'

interface Product {
  id: string
  name: string
  price: number
  image: string
  ratio: number
}

type Story =
  | { type: 'quote'; id: string; text: string; author: string }
  | { type: 'deal'; id: string; title: string; ends: number }
  | { type: 'guide'; id: string; title: string; href: string; image: string; ratio: number }

type Entry = ({ type: 'product' } & Product) | Story

const props = defineProps<{
  products: readonly Product[]
  stories: readonly Story[]
}>()

const shop = useTemplateRef<HTMLElement>('shop')

/** Puts one story after every `every` products, as long as there are stories. */
function mix(products: readonly Product[], stories: readonly Story[], every: number): Entry[] {
  return products.flatMap((product, i): Entry[] => {
    const story = (i + 1) % every === 0 ? stories[(i + 1) / every - 1] : undefined
    return story ? [{ type: 'product', ...product }, story] : [{ type: 'product', ...product }]
  })
}

const entries = computed(() => mix(props.products, props.stories, 4))

/** A deal's clock, running only while its cell is in the view. */
const DealClock = defineComponent({
  props: { ends: { type: Number, required: true } },
  setup(props) {
    const text = ref('')
    let timer: ReturnType<typeof setInterval> | undefined
    const tick = () => {
      const left = Math.max(0, props.ends - Date.now())
      text.value = new Date(left).toISOString().slice(11, 19)
    }
    onMounted(() => {
      tick()
      timer = setInterval(tick, 1000)
    })
    onUnmounted(() => clearInterval(timer))
    return () => h('time', text.value)
  },
})

const getKey = (entry: Entry) => entry.id
// Pictures keep their format. Text gets a flat box plus room that grows
// with the reader's text size, so it fits in narrow lanes too.
const getAspectRatio = (entry: Entry) => ('ratio' in entry ? entry.ratio : 4)
const getExtra = (entry: Entry, _index: number, { rem }: { rem: number }) => {
  if (entry.type === 'product') return 3.75 * rem
  if (entry.type === 'quote') return 11 * rem
  return entry.type === 'deal' ? 9 * rem : 0
}
const getLabel = (entry: Entry) =>
  entry.type === 'product'
    ? entry.name
    : entry.type === 'quote'
      ? `Quote by ${entry.author}`
      : entry.title
const lanes = { 0: 2, 560: 3, 840: 4 }

onMounted(() => {
  const root = shop.value?.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'feed'
})
</script>

<template>
  <div ref="shop" class="shop">
    <LaneFlow
      label="Products and stories"
      :items="entries"
      exhausted
      :get-key="getKey"
      :get-aspect-ratio="getAspectRatio"
      :get-extra="getExtra"
      :get-label="getLabel"
      :lanes="lanes"
      :gap="14"
      :padding="14"
    >
      <template #default="{ item: entry }: { item: Entry }">
        <div v-if="entry.type === 'product'" class="tile">
          <img :src="entry.image" alt="" />
          <span class="name">{{ entry.name }}</span
          ><span class="price">€{{ entry.price }}</span>
        </div>
        <blockquote v-else-if="entry.type === 'quote'" class="quote">
          <p>{{ entry.text }}</p>
          <footer>{{ entry.author }}</footer>
        </blockquote>
        <div v-else-if="entry.type === 'deal'" class="deal">
          <strong>{{ entry.title }}</strong
          ><span>Ends in</span><DealClock :ends="entry.ends" />
        </div>
        <a v-else-if="entry.type === 'guide'" class="guide" :href="entry.href">
          <img :src="entry.image" alt="" /><span>{{ entry.title }}</span>
        </a>
      </template>
    </LaneFlow>
  </div>
</template>
