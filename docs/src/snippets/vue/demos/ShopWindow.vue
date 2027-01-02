<script setup lang="ts">
import { LaneFlow, type LaneFlowExposed } from '@laneflow/vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'

interface Product {
  id: string
  name: string
  price: number
  text: string
  image: string
  ratio: number
}

defineProps<{ products: readonly Product[] }>()

/** Milliseconds without a touch until the screen puts the details away. */
const AWAY = 20_000

const screen = useTemplateRef<HTMLElement>('screen')
const sheet = useTemplateRef<HTMLDialogElement>('sheet')
const flow = useTemplateRef<LaneFlowExposed>('flow')
const paused = ref(false)
let away: ReturnType<typeof setTimeout> | undefined
let resume = false

const getKey = (product: Product) => product.id
const getAspectRatio = (product: Product) => product.ratio
const getLabel = (product: Product) => product.name
// The middle lane runs the other way. Two seconds after the last touch,
// the lanes start again, even if a finger or a mouse rests on the screen.
const drift = {
  speed: 36,
  lanes: [1, -0.8, 1.2],
  idle: 2000,
  maxHold: 4000,
  pauseControl: 'custom' as const,
}

function toggle(): void {
  if (paused.value) flow.value?.resume()
  else flow.value?.pause()
  paused.value = flow.value?.paused ?? !paused.value
}

function stay(): void {
  clearTimeout(away)
  away = setTimeout(() => sheet.value?.close(), AWAY)
}

function open(product: Product): void {
  const dialog = sheet.value
  if (!dialog) return
  const image = dialog.querySelector<HTMLImageElement>('img')
  const name = dialog.querySelector('h2')
  const text = dialog.querySelector('p')
  const price = dialog.querySelector('div > strong')
  if (image) image.src = product.image
  if (name) name.textContent = product.name
  if (text) text.textContent = product.text
  if (price) price.textContent = `€${product.price}`
  stay()
  if (dialog.open) return
  // Someone may have paused the lanes with the button: leave them paused then.
  resume = !(flow.value?.paused ?? false)
  flow.value?.pause()
  paused.value = flow.value?.paused ?? true
  dialog.show()
}

function onItemClick(product: Product): void {
  open(product)
}

function onSheetClick(event: MouseEvent): void {
  if ((event.target as Element).closest('button')) sheet.value?.close()
  else stay()
}

function onSheetKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') sheet.value?.close()
  else stay()
}

function onSheetClose(): void {
  clearTimeout(away)
  if (resume) flow.value?.resume()
  paused.value = flow.value?.paused ?? false
}

onMounted(() => {
  const root = screen.value?.querySelector<HTMLElement>('.lanes > div')
  if (root) root.id = 'window'
})

onBeforeUnmount(() => {
  clearTimeout(away)
})
</script>

<template>
  <div ref="screen" class="screen">
    <header>
      <strong>New in store</strong>
      <span>Touch what you like</span>
      <button type="button" @click="toggle">{{ paused ? 'Resume motion' : 'Pause motion' }}</button>
    </header>
    <div class="lanes">
      <LaneFlow
        ref="flow"
        label="New in store"
        :items="products"
        :get-key="getKey"
        :get-aspect-ratio="getAspectRatio"
        :get-label="getLabel"
        :lanes="3"
        :gap="10"
        :padding="10"
        exhausted
        loop
        :drift="drift"
      >
        <template #default="{ item: product }: { item: Product }">
          <button
            type="button"
            class="item"
            :data-id="product.id"
            :aria-label="product.name"
            @click="onItemClick(product)"
          >
            <img :src="product.image" alt="" />
          </button>
        </template>
      </LaneFlow>
    </div>
    <dialog
      id="sheet"
      ref="sheet"
      aria-labelledby="sheet-name"
      @click="onSheetClick"
      @keydown="onSheetKeydown"
      @close="onSheetClose"
    >
      <img alt="" />
      <div>
        <h2 id="sheet-name">Product</h2>
        <p></p>
        <strong></strong>
        <button type="button">Back</button>
      </div>
    </dialog>
  </div>
</template>
