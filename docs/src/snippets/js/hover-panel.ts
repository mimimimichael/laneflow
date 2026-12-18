// A tile that grows into a large panel on hover or focus, over its
// neighbours, without moving any other item. Nothing here needs laneflow
// beyond what every flow has: the cells it renders into.

/** Distance in pixels that an open panel keeps from the edges of the flow. */
const PAD = 8
/** Height in pixels of the details below the picture in an open panel. */
const DETAILS = 200

/**
 * Opens a cell's `.tile` as a panel while the pointer or keyboard focus is on
 * it. Each cell needs `data-ratio` with its picture's aspect ratio. Returns a
 * function that removes the listeners.
 */
export function hoverPanels(root: HTMLElement): () => void {
  let open: { cell: HTMLElement; tile: HTMLElement } | undefined

  function close(): void {
    if (!open) return
    const { cell, tile } = open
    cell.classList.remove('open')
    // Paint containment back on: only the open cell ever goes without it.
    cell.style.contain = 'strict'
    for (const side of ['left', 'top', 'width', 'right', 'bottom', '--pic']) {
      tile.style.removeProperty(side)
    }
    open = undefined
  }

  function expand(cell: HTMLElement): void {
    const tile = cell.querySelector<HTMLElement>('.tile')
    if (!tile || open?.cell === cell) return
    close()
    // Without paint containment the panel may draw outside its cell; the
    // z-index lifts it above the neighbours. Their positions do not change.
    cell.style.contain = 'size layout style'
    cell.classList.add('open')
    open = { cell, tile }
    const c = cell.getBoundingClientRect()
    const r = root.getBoundingClientRect()
    // Wider than the lane, centred on it, kept inside the flow.
    const width = Math.min(Math.max(c.width * 1.7, 300), r.width - 2 * PAD)
    const left = Math.min(
      Math.max(c.left - (width - c.width) / 2, r.left + PAD),
      r.right - PAD - width,
    )
    // Starts just above the tile and stays in the visible part of the flow;
    // the picture gives up height when the panel would not fit.
    const top = Math.max(r.top, 0) + PAD
    const bottom = Math.min(r.bottom, innerHeight) - PAD
    const ratio = Number(cell.dataset.ratio) || 1
    const pic = Math.max(80, Math.min(width / ratio, bottom - top - DETAILS))
    const y = Math.min(Math.max(c.top - 16, top), bottom - pic - DETAILS)
    tile.style.setProperty('--pic', `${pic}px`)
    tile.style.width = `${width}px`
    tile.style.left = `${left - c.left}px`
    tile.style.top = `${y - c.top}px`
    tile.style.right = 'auto'
    tile.style.bottom = 'auto'
  }

  const cellOf = (event: Event): HTMLElement | null =>
    (event.target as Element).closest<HTMLElement>('[data-laneflow-slot]')
  const enter = (event: Event): void => {
    const cell = cellOf(event)
    if (cell) expand(cell)
  }
  const key = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') close()
  }
  root.addEventListener('pointerover', enter)
  root.addEventListener('focusin', enter)
  root.addEventListener('pointerleave', close)
  root.addEventListener('keydown', key)
  root.addEventListener('scroll', close, { passive: true })
  return () => {
    close()
    root.removeEventListener('pointerover', enter)
    root.removeEventListener('focusin', enter)
    root.removeEventListener('pointerleave', close)
    root.removeEventListener('keydown', key)
    root.removeEventListener('scroll', close)
  }
}
