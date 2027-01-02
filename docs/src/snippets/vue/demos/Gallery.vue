<script setup lang="ts">
import type { CellInfo } from '@laneflow/core'
import { LaneFlow, type LaneFlowExposed } from '@laneflow/vue'
import { nextTick, onMounted, useTemplateRef } from 'vue'

interface Print {
  id: string
  title: string
  width: number
  height: number
  thumbnail: string
  image: string
}

const props = defineProps<{ prints: readonly Print[] }>()

const gallery = useTemplateRef<HTMLElement>('gallery')
const lightbox = useTemplateRef<HTMLDialogElement>('lightbox')
const picture = useTemplateRef<HTMLImageElement>('picture')
const caption = useTemplateRef<HTMLElement>('caption')
const flow = useTemplateRef<LaneFlowExposed>('flow')
let current = 0
let root: HTMLElement | undefined

const getKey = (print: Print) => print.id
const getAspectRatio = (print: Print) => print.width / print.height
const getLabel = (print: Print) => print.title
const lanes = { 0: 2, 480: 3, 760: 4 }

function show(index: number): void {
  const print = props.prints[index]
  if (!print) return
  current = index
  const image = picture.value
  if (image) {
    image.src = print.image
    image.alt = print.title
    // The size is known before the picture loads, so the dialog never jumps.
    image.width = print.width
    image.height = print.height
    image.style.setProperty('--ratio', String(print.width / print.height))
  }
  const label = caption.value
  if (label) label.textContent = `${print.title} (${index + 1} of ${props.prints.length})`
  // The wall follows behind the dialog, also to pictures that were never rendered.
  flow.value?.scrollTo({ index }, { align: 'nearest' })
}

function step(by: number): void {
  show((current + by + props.prints.length) % props.prints.length)
}

function thumbnail(): HTMLElement | null {
  return root?.querySelector<HTMLElement>(`[data-index="${current}"]`) ?? null
}

async function open(index: number): Promise<void> {
  show(index)
  const dialog = lightbox.value
  if (!dialog) return
  dialog.showModal()
  await nextTick()
  await nextTick()
  const from = thumbnail()?.getBoundingClientRect()
  const image = picture.value
  if (!from || !image || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const to = image.getBoundingClientRect()
  const x = from.left + from.width / 2 - (to.left + to.width / 2)
  const y = from.top + from.height / 2 - (to.top + to.height / 2)
  image.animate(
    { transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, 'none'] },
    { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  )
}

function onWallClick(event: MouseEvent): void {
  const button = (event.target as Element).closest<HTMLElement>('[data-index]')
  if (button) void open(Number(button.dataset.index))
}

function onLightboxClick(event: MouseEvent): void {
  const target = event.target as Element
  const by = target.closest<HTMLElement>('[data-step]')?.dataset.step
  if (by) step(Number(by))
  // A click on the dialog itself is a click next to the picture.
  else if (target === lightbox.value || target.closest('[data-close]')) lightbox.value?.close()
}

function onLightboxKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowLeft') step(-1)
  if (event.key === 'ArrowRight') step(1)
}

// Focus goes to the picture seen last, not to the one that opened the dialog.
// Some browsers leave a half-visible element where it is, so the page scrolls explicitly.
async function onLightboxClose(): Promise<void> {
  await nextTick()
  await nextTick()
  const print = thumbnail()
  print?.focus({ preventScroll: true })
  print?.scrollIntoView({ block: 'nearest' })
}

onMounted(() => {
  root = gallery.value?.querySelector<HTMLElement>(':scope > div') ?? undefined
  if (root) root.id = 'prints'
})
</script>

<template>
  <div ref="gallery" class="gallery" @click="onWallClick">
    <LaneFlow
      ref="flow"
      label="Prints"
      :items="prints"
      exhausted
      :get-key="getKey"
      :get-aspect-ratio="getAspectRatio"
      :get-label="getLabel"
      :lanes="lanes"
      :gap="10"
      :padding="10"
    >
      <template #default="{ item: print, info }: { item: Print; info: CellInfo }">
        <button type="button" class="print" :data-index="info.index">
          <img :src="print.thumbnail" :alt="print.title" />
        </button>
      </template>
    </LaneFlow>
  </div>
  <dialog
    id="lightbox"
    ref="lightbox"
    aria-label="Print viewer"
    @click="onLightboxClick"
    @keydown="onLightboxKeydown"
    @close="onLightboxClose"
  >
    <figure>
      <img ref="picture" alt="" />
      <figcaption ref="caption" aria-live="polite"></figcaption>
    </figure>
    <button type="button" data-step="-1" aria-label="Previous print">‹</button>
    <button type="button" data-step="1" aria-label="Next print">›</button>
    <button type="button" data-close aria-label="Close">×</button>
  </dialog>
</template>
