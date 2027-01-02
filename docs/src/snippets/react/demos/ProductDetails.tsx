import { LaneFlow } from '@laneflow/react'
import { useEffect, useRef } from 'react'

interface Product {
  id: string
  name: string
  price: number
  text: string
  image: string
  ratio: number
}

/** Distance in pixels that an open panel keeps from the edges of the flow. */
const PAD = 8

/** The scroller of the flow inside its positioned container. */
function scroller(container: HTMLElement): HTMLElement {
  return (
    container.querySelector<HTMLElement>('[data-laneflow-content]')?.parentElement ??
    container.querySelector<HTMLElement>(':scope > div') ??
    container
  )
}

/** A product flow whose tiles open into a panel with details on click. */
export function ProductDetails({ products }: { products: readonly Product[] }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const root = scroller(container)
    root.id = 'products'
    let open: HTMLElement | undefined

    /** Moves the tile from one box to its current one; boxes are relative to the cell. */
    function morph(tile: HTMLElement, from: DOMRect, done?: () => void): void {
      const cell = (tile.parentElement as HTMLElement).getBoundingClientRect()
      const frame = (box: DOMRect) => ({
        left: `${box.left - cell.left}px`,
        top: `${box.top - cell.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      })
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      const animation = tile.animate([frame(from), frame(tile.getBoundingClientRect())], {
        duration: reduced ? 0 : 220,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      })
      if (done) animation.onfinish = done
    }

    function expand(cell: HTMLElement): void {
      const tile = cell.querySelector<HTMLElement>('.tile')
      const image = cell.querySelector<HTMLImageElement>('img')
      if (!tile || !image) return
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

    const controller = new AbortController()
    const { signal } = controller
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target
        if (!(target instanceof Element)) return
        const cell = target.closest<HTMLElement>('[data-laneflow-slot]')
        const toggle = target.closest('.toggle')
        if (open && (open !== cell || toggle || target.closest('.close'))) {
          const same = open === cell
          if (same) open.querySelector<HTMLElement>('.toggle')?.focus()
          close()
          if (same) return
        }
        if (cell && toggle && container.contains(cell)) expand(cell)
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
        if (open && event.target instanceof Node && !open.contains(event.target)) close()
      },
      { signal },
    )

    return () => controller.abort()
  }, [])

  return (
    <div className="shop" ref={containerRef}>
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
        {(product) => (
          <div className="tile">
            <button type="button" className="toggle" aria-expanded={false}>
              <img src={product.image} alt="" />
              <span className="name">{product.name}</span>
              <span className="price">€{product.price}</span>
            </button>
            <div className="more">
              <p>{product.text}</p>
              <button type="button" className="buy">
                Add to bag
              </button>
            </div>
            <button type="button" className="close" aria-label="Close details">
              ×
            </button>
          </div>
        )}
      </LaneFlow>
    </div>
  )
}
