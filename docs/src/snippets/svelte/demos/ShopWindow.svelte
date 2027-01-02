<script lang="ts">
import { LaneFlow, type LaneFlowHandle } from '@laneflow/svelte'
import { onDestroy } from 'svelte'

interface Product {
  id: string
  name: string
  price: number
  text: string
  image: string
  ratio: number
}

/** Milliseconds without a touch until the screen puts the details away. */
const AWAY = 20_000

let { products }: { products: readonly Product[] } = $props()

let frame: HTMLDivElement | undefined = $state()
let sheet: HTMLDialogElement | undefined = $state()
let picture: HTMLImageElement | undefined = $state()
let heading: HTMLHeadingElement | undefined = $state()
let text: HTMLParagraphElement | undefined = $state()
let price: HTMLElement | undefined = $state()
let flow: LaneFlowHandle | undefined = $state()
let paused = $state(false)
let away: ReturnType<typeof setTimeout> | undefined
let resume = false

function toggle(): void {
  if (paused) flow?.resume()
  else flow?.pause()
  paused = !paused
}

function stay(): void {
  clearTimeout(away)
  away = setTimeout(() => sheet?.close(), AWAY)
}

function open(product: Product): void {
  if (picture) picture.src = product.image
  if (heading) heading.textContent = product.name
  if (text) text.textContent = product.text
  if (price) price.textContent = `€${product.price}`
  stay()
  if (sheet?.open) return
  // Someone may have paused the lanes with the button: leave them paused then.
  resume = !flow?.paused
  flow?.pause()
  paused = true
  sheet?.show()
}

function onSheetClick(event: MouseEvent): void {
  const target = event.target as Element
  if (target.closest('button')) sheet?.close()
  else stay()
}

function onSheetKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') sheet?.close()
  else stay()
}

function onSheetClose(): void {
  clearTimeout(away)
  if (resume) {
    flow?.resume()
    paused = false
  }
}

onDestroy(() => clearTimeout(away))

$effect(() => {
  const element = frame
  if (!element) return
  const root = element.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'window'
})
</script>

<div class="screen">
  <header>
    <strong>New in store</strong>
    <span>Touch what you like</span>
    <button type="button" onclick={toggle}>{paused ? 'Resume motion' : 'Pause motion'}</button>
  </header>
  <div class="lanes" bind:this={frame}>
    <LaneFlow
      bind:this={flow}
      label="New in store"
      items={products}
      getKey={(product) => product.id}
      getAspectRatio={(product) => product.ratio}
      getLabel={(product) => product.name}
      lanes={3}
      gap={10}
      padding={10}
      exhausted
      loop
      drift={{
        speed: 36,
        lanes: [1, -0.8, 1.2],
        idle: 2000,
        maxHold: 4000,
        pauseControl: 'custom',
      }}
    >
      {#snippet item(product)}
        <button
          type="button"
          class="item"
          data-id={product.id}
          aria-label={product.name}
          onclick={() => open(product)}
        >
          <img src={product.image} alt="" />
        </button>
      {/snippet}
    </LaneFlow>
  </div>
  <dialog
    id="sheet"
    aria-labelledby="sheet-name"
    bind:this={sheet}
    onclick={onSheetClick}
    onkeydown={onSheetKeydown}
    onclose={onSheetClose}
  >
    <img bind:this={picture} alt="" />
    <div>
      <h2 id="sheet-name" bind:this={heading}>Product</h2>
      <p bind:this={text}></p>
      <strong bind:this={price}></strong>
      <button type="button">Back</button>
    </div>
  </dialog>
</div>
