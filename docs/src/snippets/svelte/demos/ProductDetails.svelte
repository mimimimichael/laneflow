<script lang="ts">
import { LaneFlow } from '@laneflow/svelte'

interface Product {
  id: string
  name: string
  price: number
  text: string
  image: string
  ratio: number
}

let { products }: { products: readonly Product[] } = $props()

/** Distance in pixels that an open panel keeps from the edges of the flow. */
const PAD = 8

let frame: HTMLDivElement | undefined = $state()
let open: HTMLElement | undefined

function flowRoot(): HTMLElement | undefined {
  return frame?.querySelector<HTMLElement>(':scope > div') ?? undefined
}

/** Moves the tile from one box to its current one; boxes are relative to the cell. */
function morph(tile: HTMLElement, from: DOMRect, done?: () => void): void {
  const cell = (tile.parentElement as HTMLElement).getBoundingClientRect()
  const box = (rect: DOMRect) => ({
    left: `${rect.left - cell.left}px`,
    top: `${rect.top - cell.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const animation = tile.animate([box(from), box(tile.getBoundingClientRect())], {
    duration: reduced ? 0 : 220,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
  })
  if (done) animation.onfinish = done
}

function expand(cell: HTMLElement): void {
  const root = flowRoot()
  const tile = cell.querySelector<HTMLElement>('.tile')
  const image = cell.querySelector('img')
  if (!root || !tile || !image) return
  const from = tile.getBoundingClientRect()
  open = cell
  // Cells clip what is drawn outside them (contain: strict). Without paint
  // containment the panel may cover the neighbours, which do not move.
  cell.style.contain = 'size layout style'
  cell.classList.add('open', 'raised')
  cell.querySelector('.toggle')?.setAttribute('aria-expanded', 'true')

  // Wider than the lane, centered on it, inside the flow.
  const lane = cell.getBoundingClientRect()
  const view = root.getBoundingClientRect()
  const width = Math.min(Math.max(lane.width * 1.7, 320), root.clientWidth - 2 * PAD)
  const right = view.left + root.clientWidth - PAD - width
  const left = Math.max(view.left + PAD, Math.min(lane.left - (width - lane.width) / 2, right))
  tile.style.width = `${width}px`
  tile.style.left = `${left - lane.left}px`

  // The picture gets the height that the details leave free in the view.
  const top = Math.max(view.top, 0) + PAD
  const bottom = Math.min(view.bottom, innerHeight) - PAD
  image.style.height = '0'
  const details = tile.offsetHeight
  const ratio = image.naturalWidth / image.naturalHeight || 1
  const picture = Math.max(80, Math.min(width / ratio, bottom - top - details))
  image.style.height = `${picture}px`
  const y = Math.max(top, Math.min(lane.top - 16, bottom - picture - details))
  tile.style.top = `${y - lane.top}px`
  morph(tile, from)
}

function close(): void {
  const cell = open
  const tile = cell?.querySelector<HTMLElement>('.tile')
  if (!cell || !tile) return
  open = undefined
  const from = tile.getBoundingClientRect()
  cell.classList.remove('open')
  cell.querySelector('.toggle')?.setAttribute('aria-expanded', 'false')
  cell.querySelector('img')?.removeAttribute('style')
  tile.removeAttribute('style')
  morph(tile, from, () => {
    if (open === cell) return
    cell.classList.remove('raised')
    cell.style.contain = 'strict'
  })
}

$effect(() => {
  const element = frame
  if (!element) return
  const root = element.querySelector<HTMLElement>(':scope > div')
  if (!root) return
  root.id = 'products'
  const controller = new AbortController()
  const { signal } = controller
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element
      const cell = target.closest<HTMLElement>('[data-laneflow-slot]')
      const toggle = target.closest('.toggle')
      if (open && (open !== cell || toggle || target.closest('.close'))) {
        const same = open === cell
        if (same) open.querySelector<HTMLElement>('.toggle')?.focus()
        close()
        if (same) return
      }
      if (cell && toggle && root.contains(cell)) expand(cell)
    },
    { signal },
  )
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !open) return
      open.querySelector<HTMLElement>('.toggle')?.focus()
      close()
    },
    { signal },
  )
  // Moving on with the keyboard closes the panel, so it never covers the focused item.
  root.addEventListener(
    'focusin',
    (event) => {
      if (open && !open.contains(event.target as Node)) close()
    },
    { signal },
  )
  return () => controller.abort()
})
</script>

<div class="shop" bind:this={frame}>
  <LaneFlow
    label="Products"
    items={products}
    exhausted
    getKey={(product) => product.id}
    getAspectRatio={(product) => product.ratio}
    getExtra={(_product, _index, { rem }) => 3.75 * rem}
    getLabel={(product) => product.name}
    lanes={{ 0: 2, 560: 3, 840: 4 }}
    gap={14}
    padding={14}
  >
    {#snippet item(product)}
      <div class="tile">
        <button type="button" class="toggle" aria-expanded="false">
          <img src={product.image} alt="" />
          <span class="name">{product.name}</span>
          <span class="price">€{product.price}</span>
        </button>
        <div class="more">
          <p>{product.text}</p>
          <button type="button" class="buy">Add to bag</button>
        </div>
        <button type="button" class="close" aria-label="Close details">×</button>
      </div>
    {/snippet}
  </LaneFlow>
</div>
