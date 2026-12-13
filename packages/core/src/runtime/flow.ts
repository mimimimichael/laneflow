import { isDev } from '../layout/env.ts'
import { createLayout, type Layout } from '../layout/layout.ts'
import type { ItemRect, Key, LayoutOptions } from '../layout/types.ts'
import { createWheelHandler, type WheelMode } from './wheel.ts'

export type { WheelMode }

/** Where scrolling happens: inside the flow's own element, or with the page. */
export type ScrollSource = 'self' | 'window'

/** What `render` learns about the cell it fills. */
export interface CellInfo {
  key: Key
  /** Index of the item in `items`. */
  index: number
  /** Position in the endless sequence; unique per mounted cell, also while looping. */
  slot: number
  /** How many times the sequence has repeated before this slot. */
  cycle: number
  lane: number
  width: number
  height: number
}

export interface LaneFlowOptions<T> extends LayoutOptions<T> {
  items: readonly T[]
  /**
   * Fills a cell. Called when a cell mounts, and again when its item object
   * or its size changes. The cell is positioned and sized by laneflow.
   */
  render: (cell: HTMLElement, item: T, info: CellInfo) => void
  /** Called before a cell is removed, to clean up what `render` set up. */
  release?: ((cell: HTMLElement, item: T) => void) | undefined
  /** Extra distance in pixels rendered beyond each edge of the viewport. Default 400. */
  overscan?: number | undefined
  /** Default `'self'`. `'window'` supports vertical lanes only. */
  scroller?: ScrollSource | undefined
  /** Wheel handling for horizontal lanes. Default `'auto'`. */
  wheel?: WheelMode | undefined
  /** No more items exist. Stops `onEndReached` and lets looping start. */
  exhausted?: boolean | undefined
  /** Distance from the end, in viewports, at which `onEndReached` fires. Default 1. */
  endThreshold?: number | undefined
  /**
   * Asks for more items. Fires once per reached end, until the last item
   * changes. Return a promise to have a rejection allow the next request.
   */
  onEndReached?: (() => unknown) | undefined
}

export interface LaneFlow<T> {
  /** Changes some options; the rest keep their values. */
  update(options: Partial<LaneFlowOptions<T>>): void
  /** The layout engine, for reading positions. */
  readonly layout: Layout<T>
  /** Removes all cells and listeners and restores the element's style. */
  destroy(): void
}

interface Cell<T> {
  el: HTMLElement
  item: T
  rect: ItemRect
}

/**
 * Size of the scrollable area while looping. Large enough that users never
 * reach an edge between rebases, small enough for every browser's limits.
 */
const SPAN = 1_000_000
/** Scroll idle time in ms before the coordinate space may be rebased. */
const IDLE = 150

const LAYOUT_KEYS = [
  'getKey',
  'getAspectRatio',
  'getExtra',
  'lanes',
  'gap',
  'padding',
  'direction',
  'loop',
  'onWarning',
]

/**
 * Renders a flow into `root`. With the `self` scroller, `root` fills its
 * nearest positioned ancestor and scrolls; with `window`, it is part of the
 * page and grows with its content.
 */
export function createLaneFlow<T>(root: HTMLElement, initial: LaneFlowOptions<T>): LaneFlow<T> {
  let o = initial
  const layout = createLayout<T>(o)
  const content = root.ownerDocument.createElement('div')
  const rootStyle = root.style.cssText
  const style = content.style
  let cells = new Map<number, Cell<T>>()
  let shift = 0
  let crossSize = -1
  let frame = 0
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  let requestedFor: Key | null | undefined
  let win = false
  let unbind = (): void => {}

  const vertical = (): boolean => layout.direction === 'vertical'
  const viewSize = (): number =>
    win ? innerHeight : vertical() ? root.clientHeight : root.clientWidth
  const getPos = (): number =>
    win ? -root.getBoundingClientRect().top : vertical() ? root.scrollTop : root.scrollLeft
  const setPos = (pos: number): void => {
    if (win) scrollTo(scrollX, scrollY + pos - getPos())
    else if (vertical()) root.scrollTop = pos
    else root.scrollLeft = pos
  }
  const mainStart = (r: ItemRect): number => (vertical() ? r.y : r.x)
  const mainSize = (r: ItemRect): number => (vertical() ? r.height : r.width)

  function schedule(): void {
    if (!frame) frame = requestAnimationFrame(render)
  }

  function onScroll(): void {
    render()
    clearTimeout(idleTimer)
    idleTimer = setTimeout(rebase, IDLE)
  }

  function bind(): void {
    win = o.scroller === 'window'
    if (win && !vertical()) {
      win = false
      const message = "The 'window' scroller supports vertical lanes only; falling back to 'self'."
      if (o.onWarning) o.onWarning({ code: 'unsupported-scroller', message })
      else if (isDev()) console.warn(`[laneflow] ${message}`)
    }
    root.style.cssText = rootStyle
    const s = root.style
    s.overflowAnchor = 'none'
    if (win) {
      s.position = 'relative'
      s.overflow = 'clip'
    } else {
      s.position = 'absolute'
      s.inset = '0'
      s.overflowX = vertical() ? 'hidden' : 'auto'
      s.overflowY = vertical() ? 'auto' : 'hidden'
    }
    style.cssText = `position:relative;contain:strict;${vertical() ? 'width' : 'height'}:100%`
    const target: EventTarget = win ? window : root
    const observer = new ResizeObserver(schedule)
    observer.observe(root)
    if (win) observer.observe(root.ownerDocument.documentElement)
    target.addEventListener('scroll', onScroll, { passive: true })
    if (win) addEventListener('resize', schedule)
    const wheel = vertical() || o.wheel === 'native' ? undefined : createWheelHandler(root, o.wheel)
    if (wheel) root.addEventListener('wheel', wheel, { passive: false })
    unbind = () => {
      observer.disconnect()
      target.removeEventListener('scroll', onScroll)
      removeEventListener('resize', schedule)
      if (wheel) root.removeEventListener('wheel', wheel)
    }
  }

  /**
   * Runs a change that moves items, keeping the item that starts closest to
   * the start of the viewport in place.
   */
  function relayout(change: () => void): void {
    const pos = getPos()
    let anchor: Cell<T> | undefined
    let best = Number.POSITIVE_INFINITY
    for (const cell of cells.values()) {
      const start = mainStart(cell.rect) + shift
      const distance = Math.abs(start - pos)
      const visible = start + mainSize(cell.rect) > pos
      if (
        visible &&
        (distance < best || (distance === best && anchor && cell.rect.slot < anchor.rect.slot))
      ) {
        anchor = cell
        best = distance
      }
    }
    const offset = anchor ? mainStart(anchor.rect) + shift - pos : 0
    change()
    const rect = anchor && layout.getRect(anchor.rect.slot)
    resize()
    if (rect) setPos(mainStart(rect) + shift - offset)
    render()
  }

  /** Sizes the scrollable content and keeps the view in place when the shift changes. */
  function resize(): void {
    const looping = layout.looping
    const next = looping && !win ? SPAN / 2 : 0
    style[vertical() ? 'height' : 'width'] = `${looping ? SPAN : layout.contentSize}px`
    if (next !== shift) {
      const pos = getPos()
      setPos(pos + next - shift)
      shift = next
    }
  }

  function render(): void {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    const v = vertical()
    const cross = v ? root.clientWidth : root.clientHeight
    if (cross !== crossSize) {
      crossSize = cross
      relayout(() => layout.setCrossSize(cross))
      return
    }
    const view = viewSize()
    const overscan = o.overscan ?? 400
    const start = getPos() - shift
    const end = start + view
    const rects = layout.query(start - overscan, end + overscan)
    const next = new Map<number, Cell<T>>()
    for (const rect of rects) {
      const item = o.items[rect.index] as T
      let cell = cells.get(rect.slot)
      cells.delete(rect.slot)
      if (cell && cell.rect.key !== rect.key) {
        drop(cell)
        cell = undefined
      }
      if (!cell) {
        const el = root.ownerDocument.createElement('div')
        el.style.cssText = 'position:absolute;left:0;top:0;contain:strict'
        content.append(el)
        cell = { el, item, rect: { ...rect, width: -1 } }
      }
      place(cell, rect, item)
      next.set(rect.slot, cell)
    }
    // Cells that left the view, except one that holds keyboard focus.
    for (const [slot, cell] of cells) {
      const rect = cell.el.contains(root.ownerDocument.activeElement) && layout.getRect(slot)
      if (rect && o.items[rect.index] !== undefined) {
        place(cell, rect, o.items[rect.index] as T)
        next.set(slot, cell)
      } else drop(cell)
    }
    cells = next
    resize()
    loadMore(end, view)
  }

  function place(cell: Cell<T>, rect: ItemRect, item: T): void {
    const s = cell.el.style
    const prev = cell.rect
    const v = vertical()
    s.transform = `translate(${rect.x + (v ? 0 : shift)}px,${rect.y + (v ? shift : 0)}px)`
    const sized = prev.width !== rect.width || prev.height !== rect.height
    if (sized) {
      s.width = `${rect.width}px`
      s.height = `${rect.height}px`
    }
    cell.rect = rect
    if (sized || cell.item !== item) {
      cell.item = item
      const { key, index, slot, cycle, lane, width, height } = rect
      o.render(cell.el, item, { key, index, slot, cycle, lane, width, height })
    }
  }

  function drop(cell: Cell<T>): void {
    o.release?.(cell.el, cell.item)
    cell.el.remove()
  }

  function loadMore(end: number, view: number): void {
    if (!o.onEndReached || o.exhausted || layout.looping) return
    const count = o.items.length
    const last = count ? o.getKey(o.items[count - 1] as T, count - 1) : null
    if (last === requestedFor) return
    const reach = end + view * (o.endThreshold ?? 1)
    if (!layout.complete) layout.query(end, reach)
    if (!layout.complete || layout.contentSize > reach) return
    requestedFor = last
    const result = o.onEndReached() as Promise<unknown> | undefined
    // A failed request allows the next one, on the next scroll or resize.
    result?.then?.(undefined, () => {
      if (requestedFor === last) requestedFor = undefined
    })
  }

  /** Moves the coordinate origin near the view while looping, so positions stay small. */
  function rebase(): void {
    if (!layout.looping) return
    const pos = getPos() - shift
    if (win ? pos < SPAN / 2 : Math.abs(pos) < SPAN / 4) return
    const delta = layout.rebase(win ? pos - SPAN / 8 : pos)
    const now = pos - delta
    layout.evict(now - SPAN / 4, now + SPAN / 4)
    setPos(getPos() - delta)
    render()
  }

  function update(partial: Partial<LaneFlowOptions<T>>): void {
    const prev = o
    o = { ...o, ...partial }
    if ('items' in partial) layout.setItems(o.items)
    if ('exhausted' in partial) layout.setExhausted(o.exhausted === true)
    if (
      LAYOUT_KEYS.some(
        (key) =>
          key in partial && prev[key as keyof typeof prev] !== partial[key as keyof typeof partial],
      )
    ) {
      relayout(() => layout.setOptions(o))
    }
    if (prev.scroller !== o.scroller || prev.wheel !== o.wheel || prev.direction !== o.direction) {
      unbind()
      bind()
      crossSize = -1
    }
    render()
  }

  layout.setItems(o.items)
  layout.setExhausted(o.exhausted === true)
  root.append(content)
  bind()
  render()

  return {
    update,
    layout,
    destroy() {
      unbind()
      cancelAnimationFrame(frame)
      clearTimeout(idleTimer)
      for (const cell of cells.values()) drop(cell)
      cells.clear()
      content.remove()
      root.style.cssText = rootStyle
    },
  }
}
