<script lang="ts">
import { LaneFlow, type LaneFlowHandle } from '@laneflow/svelte'

interface Print {
  id: string
  title: string
  width: number
  height: number
  thumbnail: string
  image: string
}

let { prints }: { prints: readonly Print[] } = $props()

let frame: HTMLDivElement | undefined = $state()
let lightbox: HTMLDialogElement | undefined = $state()
let picture: HTMLImageElement | undefined = $state()
let caption: HTMLElement | undefined = $state()
let flow: LaneFlowHandle | undefined = $state()
let current = 0

function show(index: number): void {
  const print = prints[index]
  if (!print || !picture || !caption) return
  current = index
  picture.src = print.image
  picture.alt = print.title
  // The size is known before the picture loads, so the dialog never jumps.
  picture.width = print.width
  picture.height = print.height
  picture.style.setProperty('--ratio', String(print.width / print.height))
  caption.textContent = `${print.title} (${index + 1} of ${prints.length})`
  // The wall follows behind the dialog, also to pictures that were never rendered.
  flow?.scrollTo({ index }, { align: 'nearest' })
}

function step(by: number): void {
  show((current + by + prints.length) % prints.length)
}

function thumbnail(): HTMLElement | undefined {
  return frame?.querySelector<HTMLElement>(`[data-index="${current}"]`) ?? undefined
}

function open(index: number): void {
  show(index)
  if (!lightbox) return
  lightbox.showModal()
  const from = thumbnail()?.getBoundingClientRect()
  if (!from || !picture || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const to = picture.getBoundingClientRect()
  const x = from.left + from.width / 2 - (to.left + to.width / 2)
  const y = from.top + from.height / 2 - (to.top + to.height / 2)
  picture.animate(
    { transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, 'none'] },
    { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  )
}

function onLightboxClick(event: MouseEvent): void {
  const target = event.target as Element
  const by = target.closest<HTMLElement>('[data-step]')?.dataset.step
  if (by) step(Number(by))
  // A click on the dialog itself is a click next to the picture.
  else if (target === lightbox || target.closest('[data-close]')) lightbox?.close()
}

function onLightboxKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowLeft') step(-1)
  if (event.key === 'ArrowRight') step(1)
}

function onLightboxClose(): void {
  // Focus goes to the picture seen last, not to the one that opened the dialog.
  // Some browsers leave a half-visible element where it is, so the page scrolls explicitly.
  const print = thumbnail()
  print?.focus({ preventScroll: true })
  print?.scrollIntoView({ block: 'nearest' })
}

$effect(() => {
  const element = frame
  if (!element) return
  const root = element.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'prints'
})
</script>

<div class="gallery" bind:this={frame}>
  <LaneFlow
    bind:this={flow}
    label="Prints"
    items={prints}
    exhausted
    getKey={(print) => print.id}
    getAspectRatio={(print) => print.width / print.height}
    getLabel={(print) => print.title}
    lanes={{ 0: 2, 480: 3, 760: 4 }}
    gap={10}
    padding={10}
  >
    {#snippet item(print, info)}
      <button type="button" class="print" data-index={info.index} onclick={() => open(info.index)}>
        <img src={print.thumbnail} alt={print.title} />
      </button>
    {/snippet}
  </LaneFlow>
</div>
<dialog
  id="lightbox"
  aria-label="Print viewer"
  bind:this={lightbox}
  onclick={onLightboxClick}
  onkeydown={onLightboxKeydown}
  onclose={onLightboxClose}
>
  <figure>
    <img bind:this={picture} alt="" />
    <figcaption bind:this={caption} aria-live="polite"></figcaption>
  </figure>
  <button type="button" data-step="-1" aria-label="Previous print">‹</button>
  <button type="button" data-step="1" aria-label="Next print">›</button>
  <button type="button" data-close aria-label="Close">×</button>
</dialog>
