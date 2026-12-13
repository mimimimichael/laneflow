import { isDev } from './env.ts'
import {
  isValidLaneCount,
  laneRanges,
  laneSize,
  MAX_LANES,
  referenceCrossSize,
  resolveLaneRange,
} from './lanes.ts'
import {
  clampAspectRatio,
  clampPixels,
  isValidAspectRatio,
  isValidExtra,
  mainScale,
} from './sizing.ts'
import type { Direction, ItemRect, Key, Lanes, LayoutOptions, LayoutWarning } from './types.ts'

const DEFAULT_GAP = 16

interface Measure {
  aspectRatio: number
  extra: number
}

/** Growable Float64Array / Int32Array storage, indexed by item index. */
class Column<A extends Float64Array | Int32Array> {
  data: A
  readonly #create: (length: number) => A
  constructor(create: (length: number) => A) {
    this.#create = create
    this.data = create(64)
  }
  ensure(length: number): void {
    if (length <= this.data.length) return
    let next = this.data.length
    while (next < length) next *= 2
    const grown = this.#create(next)
    grown.set(this.data)
    this.data = grown
  }
}

/**
 * Incremental lane layout. Items are placed once per lane count and only
 * re-placed from the first changed key onward; appending never moves items
 * that are already placed.
 */
export interface Layout<T> {
  /** Replaces the options. Changes to sizing or placement inputs re-place all items. */
  setOptions(options: LayoutOptions<T>): void
  /** Sets the items. Keeps the placement of the longest unchanged key prefix. */
  setItems(items: readonly T[]): void
  /** Sets the container's cross-axis size (width for vertical lanes, height for horizontal). */
  setCrossSize(size: number): void
  readonly itemCount: number
  readonly laneCount: number
  /** Cross-axis size of one lane in pixels. */
  readonly laneSize: number
  /** Main-axis size of the whole content in pixels, including padding. */
  readonly contentSize: number
  readonly direction: Direction
  /** Rect of the item at `index`, or `undefined` if out of range. */
  getRect(index: number): ItemRect | undefined
  /** Lane of the item at `index`, or -1. */
  getLane(index: number): number
  /** Indices of the items in a lane, in main-axis order. */
  getLaneItems(lane: number): readonly number[]
}

export function createLayout<T>(initialOptions: LayoutOptions<T>): Layout<T> {
  let options = initialOptions
  let items: readonly T[] = []
  let keys: Key[] = []
  let crossSize = 0

  const measures = new Map<Key, Measure>()
  const warned = new Set<string>()

  // Per-item sizing, derived from measures and direction.
  const scale = new Column((n) => new Float64Array(n))
  const extra = new Column((n) => new Float64Array(n))
  // Per-item placement for the current lane count.
  const lane = new Column((n) => new Int32Array(n))
  const prefixScale = new Column((n) => new Float64Array(n))
  const prefixFixed = new Column((n) => new Float64Array(n))

  let placedCount = 0
  let placedLanes = 0
  let placedReference = 0
  let laneScale: number[] = []
  let laneFixed: number[] = []
  let laneItems: number[][] = []

  const gap = (): number => clampPixels(options.gap ?? DEFAULT_GAP)
  const padding = (): number => clampPixels(options.padding ?? 0)
  const lanes = (): Lanes => options.lanes ?? 1
  const vertical = (): boolean => (options.direction ?? 'vertical') === 'vertical'

  function warn(warning: LayoutWarning): void {
    const id = `${warning.code}:${String(warning.key ?? warning.message)}`
    if (warned.has(id)) return
    warned.add(id)
    if (options.onWarning) options.onWarning(warning)
    else if (isDev()) console.warn(`[laneflow] ${warning.message}`)
  }

  function validateLanes(): void {
    const config = lanes()
    const counts = typeof config === 'number' ? [config] : Object.values(config)
    for (const count of counts) {
      if (!isValidLaneCount(count)) {
        warn({
          code: 'invalid-lane-count',
          message: `Lane count ${String(count)} is not a number from 1 to ${MAX_LANES}; clamping it.`,
        })
      }
    }
  }

  function measure(item: T, index: number, key: Key): Measure {
    const cached = measures.get(key)
    if (cached) return cached
    let aspectRatio = options.getAspectRatio(item, index)
    if (!isValidAspectRatio(aspectRatio)) {
      warn({
        code: 'invalid-aspect-ratio',
        key,
        index,
        message: `Item "${String(key)}" has aspect ratio ${String(aspectRatio)}; expected a finite number greater than 0. Using 1.`,
      })
      aspectRatio = 1
    }
    let fixed = options.getExtra ? options.getExtra(item, index) : 0
    if (!isValidExtra(fixed)) {
      warn({
        code: 'invalid-extra',
        key,
        index,
        message: `Item "${String(key)}" has extra ${String(fixed)}; expected a finite number of 0 or more. Using 0.`,
      })
      fixed = 0
    }
    const result = { aspectRatio: clampAspectRatio(aspectRatio), extra: clampPixels(fixed) }
    measures.set(key, result)
    return result
  }

  function resetPlacement(count: number, reference: number): void {
    placedCount = 0
    placedLanes = count
    placedReference = reference
    laneScale = new Array(count).fill(0)
    laneFixed = new Array(count).fill(0)
    laneItems = Array.from({ length: count }, () => [])
  }

  /** Drops placement of items from `from` onward. */
  function truncatePlacement(from: number): void {
    if (from >= placedCount) return
    if (from === 0) {
      resetPlacement(placedLanes, placedReference)
      return
    }
    const g = gap()
    for (let l = 0; l < placedLanes; l++) {
      const list = laneItems[l] as number[]
      while (list.length > 0 && (list[list.length - 1] as number) >= from) list.pop()
    }
    for (let l = 0; l < placedLanes; l++) {
      const list = laneItems[l] as number[]
      const last = list[list.length - 1]
      if (last === undefined) {
        laneScale[l] = 0
        laneFixed[l] = 0
      } else {
        laneScale[l] = (prefixScale.data[last] as number) + (scale.data[last] as number)
        laneFixed[l] = (prefixFixed.data[last] as number) + (extra.data[last] as number) + g
      }
    }
    placedCount = from
  }

  /** Places all items that are not placed yet, at the reference lane size. */
  function place(): void {
    const range = resolveLaneRange(lanes(), crossSize)
    const reference = laneSize(referenceCrossSize(range), range.count, gap(), padding())
    if (range.count !== placedLanes || reference !== placedReference) {
      resetPlacement(range.count, reference)
    }
    const total = items.length
    if (placedCount >= total) return
    lane.ensure(total)
    prefixScale.ensure(total)
    prefixFixed.ensure(total)
    const g = gap()
    for (let i = placedCount; i < total; i++) {
      let best = 0
      let bestEnd = Number.POSITIVE_INFINITY
      for (let l = 0; l < placedLanes; l++) {
        const end = reference * (laneScale[l] as number) + (laneFixed[l] as number)
        if (end < bestEnd) {
          bestEnd = end
          best = l
        }
      }
      lane.data[i] = best
      prefixScale.data[i] = laneScale[best] as number
      prefixFixed.data[i] = laneFixed[best] as number
      laneScale[best] = (laneScale[best] as number) + (scale.data[i] as number)
      laneFixed[best] = (laneFixed[best] as number) + (extra.data[i] as number) + g
      ;(laneItems[best] as number[]).push(i)
    }
    placedCount = total
  }

  /** Re-derives sizing for all items (after a direction change). */
  function resize(from: number): void {
    scale.ensure(items.length)
    extra.ensure(items.length)
    const isVertical = vertical()
    for (let i = from; i < items.length; i++) {
      const m = measure(items[i] as T, i, keys[i] as Key)
      scale.data[i] = mainScale(m.aspectRatio, isVertical)
      extra.data[i] = m.extra
    }
  }

  function invalidateAll(): void {
    resize(0)
    resetPlacement(0, 0)
    place()
  }

  const layout: Layout<T> = {
    setOptions(next) {
      const prev = options
      options = next
      validateLanes()
      const sizingChanged =
        prev.getAspectRatio !== next.getAspectRatio ||
        prev.getExtra !== next.getExtra ||
        prev.getKey !== next.getKey
      if (sizingChanged) {
        measures.clear()
        keys = items.map((item, i) => next.getKey(item, i))
      }
      if (
        sizingChanged ||
        (prev.direction ?? 'vertical') !== (next.direction ?? 'vertical') ||
        prev.gap !== next.gap ||
        prev.padding !== next.padding ||
        prev.lanes !== next.lanes
      ) {
        invalidateAll()
      }
    },

    setItems(next) {
      const prevItems = items
      const prevKeys = keys
      const nextKeys: Key[] = new Array(next.length)
      let prefix = 0
      let matching = true
      for (let i = 0; i < next.length; i++) {
        const item = next[i] as T
        const key = item === prevItems[i] ? (prevKeys[i] as Key) : options.getKey(item, i)
        nextKeys[i] = key
        if (matching && i < prevKeys.length && prevKeys[i] === key) prefix = i + 1
        else matching = false
      }
      items = next
      keys = nextKeys
      truncatePlacement(prefix)
      resize(prefix)
      place()
    },

    setCrossSize(size) {
      crossSize = clampPixels(size)
      place()
    },

    get itemCount() {
      return items.length
    },
    get laneCount() {
      return placedLanes
    },
    get laneSize() {
      return laneSize(crossSize, placedLanes, gap(), padding())
    },
    get contentSize() {
      const s = this.laneSize
      const g = gap()
      let max = 0
      for (let l = 0; l < placedLanes; l++) {
        if ((laneItems[l] as number[]).length === 0) continue
        const end = s * (laneScale[l] as number) + (laneFixed[l] as number) - g
        if (end > max) max = end
      }
      return max + 2 * padding()
    },
    get direction() {
      return options.direction ?? 'vertical'
    },

    getRect(index) {
      if (!Number.isInteger(index) || index < 0 || index >= placedCount) return undefined
      const s = this.laneSize
      const p = padding()
      const l = lane.data[index] as number
      const main = p + s * (prefixScale.data[index] as number) + (prefixFixed.data[index] as number)
      const mainSize = s * (scale.data[index] as number) + (extra.data[index] as number)
      const cross = p + l * (s + gap())
      const key = keys[index] as Key
      return vertical()
        ? { index, key, lane: l, x: cross, y: main, width: s, height: mainSize }
        : { index, key, lane: l, x: main, y: cross, width: mainSize, height: s }
    },

    getLane(index) {
      return index >= 0 && index < placedCount ? (lane.data[index] as number) : -1
    },

    getLaneItems(l) {
      return laneItems[l] ?? []
    },
  }

  validateLanes()
  resetPlacement(laneRanges(lanes())[0]?.count ?? 1, 0)
  return layout
}

/** Result of a one-off layout computation. */
export interface LayoutResult {
  laneCount: number
  laneSize: number
  contentSize: number
  rects: ItemRect[]
}

/**
 * Computes the layout of `items` for a container cross size in one call.
 * Pure and DOM-free; use `createLayout` for incremental updates.
 */
export function computeLayout<T>(
  items: readonly T[],
  options: LayoutOptions<T>,
  crossSize: number,
): LayoutResult {
  const layout = createLayout(options)
  layout.setCrossSize(crossSize)
  layout.setItems(items)
  const rects: ItemRect[] = new Array(items.length)
  for (let i = 0; i < items.length; i++) rects[i] = layout.getRect(i) as ItemRect
  return {
    laneCount: layout.laneCount,
    laneSize: layout.laneSize,
    contentSize: layout.contentSize,
    rects,
  }
}
