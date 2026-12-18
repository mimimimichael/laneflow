import { NumberDeque } from './deque.ts'
import { withHoles } from './holes.ts'
import { laneSize, referenceCrossSize, resolveLaneRange } from './lanes.ts'
import { createWarn, type Measure, readMeasure, validateLanes } from './measure.ts'
import { clampPixels, mainScale } from './sizing.ts'
import { createStrips } from './strips.ts'
import { type SlotTerms, TERMS, type WithTerms } from './terms.ts'
import type { Direction, ItemRect, Key, Lanes, LayoutOptions, Placement } from './types.ts'

const DEFAULT_GAP = 16

/** Upper bound of placements in one call, so degenerate input can never hang. */
const MAX_PLACEMENTS_PER_CALL = 1_000_000

/**
 * Incremental, lazily placed lane layout.
 *
 * Every slot of the (possibly endless) item sequence is placed once into a
 * lane and keeps that lane for as long as the lane count does not change.
 * Positions are stored as `laneSize * a + b`, so resizing within a lane range
 * only rescales them. Placement happens on demand, from two fronts: forward
 * past the last placed slot, and, when looping, backward before the first.
 *
 * All positions are relative to the layout origin, which `rebase` moves so
 * coordinates stay small however long a flow runs.
 */
export interface Layout<T> {
  /** Replaces the options. Changes to sizing or placement inputs re-place all items. */
  setOptions(options: LayoutOptions<T>): void
  /** Sets the items. Keeps the placement of the longest unchanged key prefix. */
  setItems(items: readonly T[]): void
  /** Marks whether the source has no more items. Looping starts only once it is exhausted. */
  setExhausted(exhausted: boolean): void
  /** Sets the container's cross-axis size (width for vertical lanes, height for horizontal). */
  setCrossSize(size: number): void

  readonly itemCount: number
  readonly laneCount: number
  /** Cross-axis size of one lane in pixels. */
  readonly laneSize: number
  readonly direction: Direction
  readonly placement: Placement
  /** True while the sequence repeats endlessly (looping enabled and source exhausted). */
  readonly looping: boolean
  /** True once every item is placed and the sequence does not loop. */
  readonly complete: boolean
  /**
   * Main-axis size of the content in pixels, including padding. Exact when
   * `complete`; otherwise an estimate from the average item size, and
   * `Infinity` while looping.
   */
  readonly contentSize: number
  /** First and last placed slot, or `undefined` if nothing is placed. */
  readonly placedSlots: { first: number; last: number } | undefined

  /**
   * Rects of all slots that intersect `[start, end)` on the main axis,
   * ordered by slot. Places more slots on demand. Cost depends on the number
   * of results, not on the number of items.
   */
  query(start: number, end: number): ItemRect[]
  /** Rect of a slot, placing up to it if needed, or `undefined` if the slot cannot exist. */
  getRect(slot: number): ItemRect | undefined
  /** Rects of one lane that intersect `[start, end)`, in main-axis order. */
  queryLane(lane: number, start: number, end: number): ItemRect[]
  /** Lane of a placed slot, or -1. */
  getLane(slot: number): number
  /** Placed slots of a lane, in main-axis order. */
  getLaneSlots(lane: number): number[]

  /**
   * Moves the origin to the start of the placed slot closest before
   * `position` and returns the distance moved in pixels. Subtract it from
   * any stored position (such as a scroll offset) to keep it stable.
   */
  rebase(position: number): number
  /**
   * Forgets placed slots that end before `start` or begin after `end`, while
   * looping. Forgotten slots are placed again on demand, seamlessly. Keeps
   * memory flat for flows that run indefinitely. Returns the number of
   * slots forgotten.
   */
  evict(start: number, end: number): number
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

export function createLayout<T>(options: LayoutOptions<T>): Layout<T> {
  return withHoles(options, (inner) =>
    options.placement === 'round-robin' ? createStrips(inner) : createBalanced(inner),
  )
}

function createBalanced<T>(initialOptions: LayoutOptions<T>): Layout<T> & WithTerms {
  let options = initialOptions
  let items: readonly T[] = []
  let keys: (Key | undefined)[] = []
  let exhausted = false
  let crossSize = 0

  const measures = new Map<Key, Measure>()
  // Per item index, filled lazily.
  let scale = new Float64Array(0)
  let extra = new Float64Array(0)
  let measured = new Uint8Array(0)

  // Placed slots form the contiguous range [firstSlot, firstSlot + slots.length).
  let firstSlot = 0
  const slotLane = new NumberDeque()
  const slotA = new NumberDeque()
  const slotB = new NumberDeque()

  // Placement state for the current lane range.
  let lanes = 1
  let reference = 0
  let laneSlots: NumberDeque[] = []
  // Next free position at the end of each lane, and start of each lane.
  let endA: number[] = []
  let endB: number[] = []
  let startA: number[] = []
  let startB: number[] = []
  // Origin of the coordinate space, in the same `a`/`b` form.
  let originA = 0
  let originB = 0
  // Sums of the scale and extra of all placed slots, for the average item
  // size behind the content size estimate. Placing adds to them; dropping
  // slots marks them stale, and the next estimate sums them again once.
  let sumScale = 0
  let sumExtra = 0
  let sumsValid = true

  const gap = (): number => clampPixels(options.gap ?? DEFAULT_GAP)
  const padding = (): number => clampPixels(options.padding ?? 0)
  const laneConfig = (): Lanes => options.lanes ?? 1
  const vertical = (): boolean => (options.direction ?? 'vertical') === 'vertical'
  const isLooping = (): boolean => options.loop === true && exhausted && items.length > 0
  const currentLaneSize = (): number => laneSize(crossSize, lanes, gap(), padding())

  const warn = createWarn(() => options)
  const validate = (): void => validateLanes(options, warn)

  function keyOf(index: number): Key {
    let key = keys[index]
    if (key === undefined) {
      key = options.getKey(items[index] as T, index)
      keys[index] = key
    }
    return key
  }

  function measure(index: number): void {
    if (measured[index] === 1) return
    const item = items[index] as T
    const key = keyOf(index)
    let m = measures.get(key)
    if (!m) {
      m = readMeasure(options, item, index, key, warn)
      measures.set(key, m)
    }
    scale[index] = mainScale(m.aspectRatio, vertical())
    extra[index] = m.extra
    measured[index] = 1
  }

  function resizeItemArrays(length: number, keepUpTo: number): void {
    const nextScale = new Float64Array(length)
    const nextExtra = new Float64Array(length)
    const nextMeasured = new Uint8Array(length)
    const keep = Math.min(keepUpTo, length, scale.length)
    nextScale.set(scale.subarray(0, keep))
    nextExtra.set(extra.subarray(0, keep))
    nextMeasured.set(measured.subarray(0, keep))
    scale = nextScale
    extra = nextExtra
    measured = nextMeasured
  }

  /** Clears all placement and starts a fresh strip at `slot`. */
  function reset(slot: number): void {
    const range = resolveLaneRange(laneConfig(), crossSize)
    lanes = range.count
    reference = laneSize(referenceCrossSize(range), lanes, gap(), padding())
    firstSlot = slot
    slotLane.clear()
    slotA.clear()
    slotB.clear()
    laneSlots = Array.from({ length: lanes }, () => new NumberDeque())
    endA = new Array(lanes).fill(0)
    endB = new Array(lanes).fill(0)
    startA = new Array(lanes).fill(0)
    startB = new Array(lanes).fill(0)
    originA = 0
    originB = 0
    sumScale = 0
    sumExtra = 0
    sumsValid = true
  }

  const placedCount = (): number => slotLane.length
  const lastSlot = (): number => firstSlot + placedCount() - 1

  /** True if `slot` refers to an item: always for 0..n-1, and for any slot while looping. */
  function slotExists(slot: number): boolean {
    if (!Number.isInteger(slot)) return false
    if (isLooping()) return true
    return slot >= 0 && slot < items.length
  }

  function itemIndex(slot: number): number {
    return mod(slot, items.length)
  }

  function addToSums(index: number): void {
    sumScale += scale[index] as number
    sumExtra += extra[index] as number
  }

  function placeForward(): boolean {
    const slot = firstSlot + placedCount()
    if (!slotExists(slot)) return false
    const index = itemIndex(slot)
    measure(index)
    let best = 0
    let bestEnd = Number.POSITIVE_INFINITY
    for (let l = 0; l < lanes; l++) {
      const end = reference * (endA[l] as number) + (endB[l] as number)
      if (end < bestEnd) {
        bestEnd = end
        best = l
      }
    }
    const a = endA[best] as number
    const b = endB[best] as number
    slotLane.pushBack(best)
    slotA.pushBack(a)
    slotB.pushBack(b)
    ;(laneSlots[best] as NumberDeque).pushBack(slot)
    endA[best] = a + (scale[index] as number)
    endB[best] = b + (extra[index] as number) + gap()
    addToSums(index)
    return true
  }

  function placeBackward(): boolean {
    const slot = firstSlot - 1
    if (!isLooping() || !slotExists(slot)) return false
    const index = itemIndex(slot)
    measure(index)
    let best = 0
    let bestStart = Number.NEGATIVE_INFINITY
    for (let l = 0; l < lanes; l++) {
      const start = reference * (startA[l] as number) + (startB[l] as number)
      if (start > bestStart) {
        bestStart = start
        best = l
      }
    }
    const a = (startA[best] as number) - (scale[index] as number)
    const b = (startB[best] as number) - (extra[index] as number) - gap()
    firstSlot = slot
    slotLane.pushFront(best)
    slotA.pushFront(a)
    slotB.pushFront(b)
    ;(laneSlots[best] as NumberDeque).pushFront(slot)
    startA[best] = a
    startB[best] = b
    addToSums(index)
    return true
  }

  /** Pixel position of an `a`/`b` pair relative to the origin. */
  function position(a: number, b: number, s: number): number {
    return padding() + s * (a - originA) + (b - originB)
  }

  function minLaneEnd(s: number): number {
    let min = Number.POSITIVE_INFINITY
    for (let l = 0; l < lanes; l++) {
      // Lane ends include a trailing gap; compare against the item end.
      const end = position(endA[l] as number, endB[l] as number, s) - gap()
      if (end < min) min = end
    }
    return min
  }

  function maxLaneStart(s: number): number {
    let max = Number.NEGATIVE_INFINITY
    for (let l = 0; l < lanes; l++) {
      const start = position(startA[l] as number, startB[l] as number, s)
      if (start > max) max = start
    }
    return max
  }

  /** Places forward until every lane reaches `target`, or items run out. */
  function ensureForward(target: number): void {
    const s = currentLaneSize()
    let budget = MAX_PLACEMENTS_PER_CALL
    while (budget-- > 0 && minLaneEnd(s) < target) {
      if (!placeForward()) return
    }
  }

  /** Places backward until every lane starts at or before `target`, while looping. */
  function ensureBackward(target: number): void {
    if (!isLooping()) return
    const s = currentLaneSize()
    let budget = MAX_PLACEMENTS_PER_CALL
    while (budget-- > 0 && maxLaneStart(s) > target) {
      if (!placeBackward()) return
    }
  }

  function rectAt(slot: number, s: number): ItemRect {
    const offset = slot - firstSlot
    const index = itemIndex(slot)
    const lane = slotLane.at(offset)
    const main = position(slotA.at(offset), slotB.at(offset), s)
    const mainSize = s * (scale[index] as number) + (extra[index] as number)
    const cross = padding() + lane * (s + gap())
    const key = keyOf(index)
    const cycle = Math.floor(slot / items.length)
    return vertical()
      ? { slot, index, key, cycle, lane, x: cross, y: main, width: s, height: mainSize }
      : { slot, index, key, cycle, lane, x: main, y: cross, width: mainSize, height: s }
  }

  /** Drops placed slots from `slot` onward and rebuilds the lane ends. */
  function truncateFrom(slot: number): void {
    if (slot > lastSlot()) return
    if (slot <= firstSlot) {
      reset(0)
      return
    }
    sumsValid = false
    while (lastSlot() >= slot) {
      const lane = slotLane.popBack() as number
      slotA.popBack()
      slotB.popBack()
      ;(laneSlots[lane] as NumberDeque).popBack()
    }
    rebuildEnds()
  }

  /** Drops all slots before 0 (backward placements) and rebuilds lane starts. */
  function dropBackward(): void {
    if (firstSlot >= 0) return
    if (lastSlot() < 0) {
      reset(0)
      return
    }
    sumsValid = false
    while (firstSlot < 0) {
      const lane = slotLane.popFront() as number
      slotA.popFront()
      slotB.popFront()
      ;(laneSlots[lane] as NumberDeque).popFront()
      firstSlot++
    }
    rebuildStarts()
  }

  function rebuildEnds(): void {
    for (let l = 0; l < lanes; l++) {
      const last = (laneSlots[l] as NumberDeque).last()
      if (last === undefined) {
        endA[l] = startA[l] as number
        endB[l] = startB[l] as number
      } else {
        const offset = last - firstSlot
        const index = itemIndex(last)
        endA[l] = slotA.at(offset) + (scale[index] as number)
        endB[l] = slotB.at(offset) + (extra[index] as number) + gap()
      }
    }
  }

  function rebuildStarts(): void {
    for (let l = 0; l < lanes; l++) {
      const first = (laneSlots[l] as NumberDeque).first()
      if (first === undefined) {
        startA[l] = endA[l] as number
        startB[l] = endB[l] as number
      } else {
        const offset = first - firstSlot
        startA[l] = slotA.at(offset)
        startB[l] = slotB.at(offset)
      }
    }
  }

  /** Average main-axis size of a placed slot including its gap. Constant time while placing. */
  function averageMainSize(s: number): number {
    const count = placedCount()
    if (count === 0) return s + gap()
    if (!sumsValid) {
      sumScale = 0
      sumExtra = 0
      for (let i = 0; i < count; i++) addToSums(itemIndex(firstSlot + i))
      sumsValid = true
    }
    return (s * sumScale + sumExtra) / count + gap()
  }

  const layout: Layout<T> & WithTerms = {
    setOptions(next) {
      const prev = options
      options = next
      validate()
      const sizingChanged =
        prev.getAspectRatio !== next.getAspectRatio ||
        prev.getExtra !== next.getExtra ||
        prev.rem !== next.rem ||
        prev.getKey !== next.getKey
      if (sizingChanged) {
        measures.clear()
        keys = []
      }
      const directionChanged = (prev.direction ?? 'vertical') !== (next.direction ?? 'vertical')
      if (sizingChanged || directionChanged) measured = new Uint8Array(items.length)
      if (
        sizingChanged ||
        directionChanged ||
        prev.gap !== next.gap ||
        prev.padding !== next.padding ||
        prev.lanes !== next.lanes
      ) {
        reset(0)
      } else if ((prev.loop === true) !== (next.loop === true)) {
        dropBackward()
        truncateFrom(items.length)
      }
    },

    setItems(next) {
      const prevItems = items
      const prevKeys = keys
      const prevLength = prevItems.length
      // Only placed real slots can be affected by a change of items.
      const checkUpTo = Math.min(prevLength, next.length, Math.max(0, lastSlot() + 1))
      const nextKeys: (Key | undefined)[] = []
      let prefix = checkUpTo
      for (let i = 0; i < checkUpTo; i++) {
        if (next[i] === prevItems[i]) {
          nextKeys[i] = prevKeys[i]
          continue
        }
        const prevKey = prevKeys[i] ?? options.getKey(prevItems[i] as T, i)
        const key = options.getKey(next[i] as T, i)
        if (key !== prevKey) {
          prefix = i
          break
        }
        nextKeys[i] = key
      }
      const lengthChanged = next.length !== prevLength
      // Slots past the old length (loop repetitions) map to different items once the length changes.
      let cut = Number.POSITIVE_INFINITY
      if (prefix < checkUpTo) cut = prefix
      if (lengthChanged) cut = Math.min(cut, prevLength, next.length)

      items = next
      keys = nextKeys
      resizeItemArrays(next.length, Math.min(prefix, next.length))

      if (next.length === 0) {
        reset(0)
        return
      }
      if (cut === Number.POSITIVE_INFINITY) return
      if (firstSlot < 0) dropBackward()
      if (cut <= firstSlot) reset(0)
      else truncateFrom(cut)
    },

    setExhausted(value) {
      if (exhausted === value) return
      exhausted = value
      if (!value) {
        dropBackward()
        truncateFrom(items.length)
      }
    },

    setCrossSize(size) {
      const nextSize = clampPixels(size)
      if (nextSize === crossSize) return
      crossSize = nextSize
      const range = resolveLaneRange(laneConfig(), crossSize)
      const nextReference = laneSize(referenceCrossSize(range), range.count, gap(), padding())
      if (range.count !== lanes || nextReference !== reference) {
        // Keep the strip anchored where it was while looping; otherwise restart at 0.
        reset(isLooping() && placedCount() > 0 ? firstSlot : 0)
      }
    },

    get itemCount() {
      return items.length
    },
    get laneCount() {
      return lanes
    },
    get laneSize() {
      return currentLaneSize()
    },
    get direction() {
      return options.direction ?? 'vertical'
    },
    get placement() {
      return 'balanced' as const
    },
    get looping() {
      return isLooping()
    },
    get complete() {
      return !isLooping() && firstSlot === 0 && placedCount() >= items.length
    },
    get contentSize() {
      if (isLooping()) return Number.POSITIVE_INFINITY
      const s = currentLaneSize()
      const g = gap()
      const p = padding()
      let max = 0
      let min = Number.POSITIVE_INFINITY
      for (let l = 0; l < lanes; l++) {
        const empty = (laneSlots[l] as NumberDeque).length === 0
        const end = empty ? 0 : position(endA[l] as number, endB[l] as number, s) - g - p
        if (end > max) max = end
        if (end < min) min = end
      }
      const remaining = items.length - Math.max(0, lastSlot() + 1)
      if (remaining > 0) {
        const estimate = min + Math.ceil(remaining / lanes) * averageMainSize(s)
        if (estimate > max) max = estimate
      }
      return max + 2 * p
    },
    get placedSlots() {
      return placedCount() > 0 ? { first: firstSlot, last: lastSlot() } : undefined
    },

    query(start, end) {
      if (!(end > start)) return []
      ensureForward(end)
      ensureBackward(start)
      const s = currentLaneSize()
      const result: ItemRect[] = []
      for (let l = 0; l < lanes; l++) {
        const list = laneSlots[l] as NumberDeque
        const endOf = (slot: number): number => {
          const offset = slot - firstSlot
          const index = itemIndex(slot)
          return (
            position(slotA.at(offset), slotB.at(offset), s) +
            s * (scale[index] as number) +
            (extra[index] as number)
          )
        }
        let k = list.lowerBound((slot) => endOf(slot) > start)
        for (; k < list.length; k++) {
          const slot = list.at(k)
          const offset = slot - firstSlot
          if (position(slotA.at(offset), slotB.at(offset), s) >= end) break
          result.push(rectAt(slot, s))
        }
      }
      return result.sort((a, b) => a.slot - b.slot)
    },

    getRect(slot) {
      if (!slotExists(slot)) return undefined
      let budget = MAX_PLACEMENTS_PER_CALL
      while (slot > lastSlot() && budget-- > 0) if (!placeForward()) return undefined
      while (slot < firstSlot && budget-- > 0) if (!placeBackward()) return undefined
      if (slot < firstSlot || slot > lastSlot()) return undefined
      return rectAt(slot, currentLaneSize())
    },

    [TERMS](slot: number): SlotTerms | undefined {
      if (!layout.getRect(slot)) return undefined
      const offset = slot - firstSlot
      const index = itemIndex(slot)
      return {
        lane: slotLane.at(offset),
        a: slotA.at(offset) - originA,
        b: slotB.at(offset) - originB,
        scale: scale[index] as number,
        extra: extra[index] as number,
      }
    },

    queryLane(lane, start, end) {
      return layout.query(start, end).filter((rect) => rect.lane === lane)
    },

    getLane(slot) {
      return slot >= firstSlot && slot <= lastSlot() && Number.isInteger(slot)
        ? slotLane.at(slot - firstSlot)
        : -1
    },

    getLaneSlots(lane) {
      const list = laneSlots[lane]
      if (!list) return []
      return Array.from({ length: list.length }, (_, i) => list.at(i))
    },

    rebase(target) {
      if (placedCount() === 0 || !Number.isFinite(target)) return 0
      const s = currentLaneSize()
      // Closest placed slot starting at or before target.
      let bestOffset = -1
      let bestPosition = Number.NEGATIVE_INFINITY
      for (let l = 0; l < lanes; l++) {
        const list = laneSlots[l] as NumberDeque
        const k =
          list.lowerBound((slot) => {
            const o = slot - firstSlot
            return position(slotA.at(o), slotB.at(o), s) > target
          }) - 1
        if (k < 0) continue
        const offset = list.at(k) - firstSlot
        const p = position(slotA.at(offset), slotB.at(offset), s)
        if (p > bestPosition) {
          bestPosition = p
          bestOffset = offset
        }
      }
      if (bestOffset < 0) return 0
      const delta = bestPosition - padding()
      originA = slotA.at(bestOffset)
      originB = slotB.at(bestOffset)
      return delta
    },

    evict(start, end) {
      if (!isLooping()) return 0
      const s = currentLaneSize()
      let evicted = 0
      const endOfOffset = (offset: number): number => {
        const index = itemIndex(firstSlot + offset)
        return (
          position(slotA.at(offset), slotB.at(offset), s) +
          s * (scale[index] as number) +
          (extra[index] as number)
        )
      }
      // Keep at least one slot so the strip never loses its anchor.
      let front = 0
      while (placedCount() > 1 && endOfOffset(0) < start) {
        const lane = slotLane.popFront() as number
        slotA.popFront()
        slotB.popFront()
        ;(laneSlots[lane] as NumberDeque).popFront()
        firstSlot++
        front++
      }
      if (front > 0) rebuildStarts()
      let back = 0
      while (
        placedCount() > 1 &&
        position(slotA.at(placedCount() - 1), slotB.at(placedCount() - 1), s) > end
      ) {
        const lane = slotLane.popBack() as number
        slotA.popBack()
        slotB.popBack()
        ;(laneSlots[lane] as NumberDeque).popBack()
        back++
      }
      if (back > 0) rebuildEnds()
      evicted = front + back
      if (evicted > 0) sumsValid = false
      return evicted
    },
  }

  validate()
  reset(0)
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
 * Pure and DOM-free; use `createLayout` for incremental and endless layouts.
 */
export function computeLayout<T>(
  items: readonly T[],
  options: LayoutOptions<T>,
  crossSize: number,
): LayoutResult {
  const layout = createLayout({ ...options, loop: false })
  layout.setCrossSize(crossSize)
  layout.setItems(items)
  // One rect per present item: missing (`null` or `undefined`) entries take no slot.
  const rects: ItemRect[] = new Array(layout.itemCount)
  for (let i = 0; i < rects.length; i++) rects[i] = layout.getRect(i) as ItemRect
  return {
    laneCount: layout.laneCount,
    laneSize: layout.laneSize,
    contentSize: layout.contentSize,
    rects,
  }
}
