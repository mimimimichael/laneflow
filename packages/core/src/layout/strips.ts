import { laneSize, resolveLaneRange } from './lanes.ts'
import type { Layout } from './layout.ts'
import { createWarn, type Measure, readMeasure, validateLanes } from './measure.ts'
import { clampPixels, mainScale } from './sizing.ts'
import { type SlotTerms, TERMS, type WithTerms } from './terms.ts'
import type { ItemRect, Key, LayoutOptions } from './types.ts'

const DEFAULT_GAP = 16
/** Upper bound of rects per lane query, so degenerate input can never hang. */
const MAX_RESULTS = 100_000

const mod = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

interface Strip {
  /** Number of entries per cycle (looping) or in total. */
  count: number
  /** Prefix sums of the main-axis scale and of extra plus gap, `count + 1` entries. */
  a: Float64Array
  b: Float64Array
}

/**
 * Round-robin lane layout: slot `s` goes to lane `s mod lanes`, so every lane
 * is an independent strip. Positions are computed, not stored: a looping lane
 * repeats with a fixed period, so any position, however far away, costs a
 * prefix-sum lookup. This lets lanes drift apart without bound while memory
 * stays flat.
 */
export function createStrips<T>(initialOptions: LayoutOptions<T>): Layout<T> {
  let options = initialOptions
  let items: readonly T[] = []
  let keys: (Key | undefined)[] = []
  let exhausted = false
  let crossSize = 0
  let lanes = 1
  let origin = 0
  let strips: Strip[] | undefined
  const measures = new Map<Key, Measure>()
  const warn = createWarn(() => options)

  const gap = (): number => clampPixels(options.gap ?? DEFAULT_GAP)
  const padding = (): number => clampPixels(options.padding ?? 0)
  const vertical = (): boolean => (options.direction ?? 'vertical') === 'vertical'
  const looping = (): boolean => options.loop === true && exhausted && items.length > 0
  const size = (): number => laneSize(crossSize, lanes, gap(), padding())

  function keyOf(index: number): Key {
    let key = keys[index]
    if (key === undefined) {
      key = options.getKey(items[index] as T, index)
      keys[index] = key
    }
    return key
  }

  function measure(index: number): Measure {
    const key = keyOf(index)
    let m = measures.get(key)
    if (!m) {
      m = readMeasure(options, items[index] as T, index, key, warn)
      measures.set(key, m)
    }
    return m
  }

  function build(): Strip[] {
    if (strips) return strips
    const n = items.length
    const g = gap()
    const v = vertical()
    strips = Array.from({ length: lanes }, (_, lane) => {
      const count = looping() ? n / gcd(n, lanes) : Math.max(0, Math.ceil((n - lane) / lanes))
      const a = new Float64Array(count + 1)
      const b = new Float64Array(count + 1)
      for (let k = 0; k < count; k++) {
        const m = measure(mod(lane + k * lanes, n))
        a[k + 1] = (a[k] as number) + mainScale(m.aspectRatio, v)
        b[k + 1] = (b[k] as number) + m.extra + g
      }
      return { count, a, b }
    })
    return strips
  }

  const invalidate = (): void => {
    strips = undefined
  }

  /** Main-axis start of the `k`-th entry of a lane. */
  function startOf(strip: Strip, k: number, s: number): number {
    const { count, a, b } = strip
    const q = Math.floor(k / count)
    const r = k - q * count
    return (
      padding() +
      s * (q * (a[count] as number) + (a[r] as number)) +
      (q * (b[count] as number) + (b[r] as number)) -
      origin
    )
  }

  const endOf = (strip: Strip, k: number, s: number): number => startOf(strip, k + 1, s) - gap()

  function rect(lane: number, k: number, s: number, strip: Strip): ItemRect {
    const slot = lane + k * lanes
    const index = mod(slot, items.length)
    const main = startOf(strip, k, s)
    const extent = endOf(strip, k, s) - main
    const cross = padding() + lane * (s + gap())
    const key = keyOf(index)
    const cycle = Math.floor(slot / items.length)
    return vertical()
      ? { slot, index, key, cycle, lane, x: cross, y: main, width: s, height: extent }
      : { slot, index, key, cycle, lane, x: main, y: cross, width: extent, height: s }
  }

  function queryLane(lane: number, start: number, end: number): ItemRect[] {
    const strip = build()[lane]
    if (!strip || strip.count === 0 || !(end > start)) return []
    const s = size()
    const loop = looping()
    const period = startOf(strip, strip.count, s) - startOf(strip, 0, s)
    if (loop && !(period > 0)) return []
    // First entry that ends after `start`: binary search between two cycle bounds.
    let lo = 0
    let hi = strip.count
    if (loop) {
      lo = (Math.floor((start - startOf(strip, 0, s)) / period) - 1) * strip.count
      hi = lo + 3 * strip.count
    }
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (endOf(strip, mid, s) > start) hi = mid
      else lo = mid + 1
    }
    const result: ItemRect[] = []
    for (let k = lo; result.length < MAX_RESULTS && (loop || k < strip.count); k++) {
      if (startOf(strip, k, s) >= end) break
      result.push(rect(lane, k, s, strip))
    }
    return result
  }

  const exists = (slot: number): boolean =>
    Number.isInteger(slot) && (looping() || (slot >= 0 && slot < items.length))

  const layout: Layout<T> & WithTerms = {
    setOptions(next) {
      const prev = options
      options = next
      validateLanes(options, warn)
      if (
        prev.getAspectRatio !== next.getAspectRatio ||
        prev.getExtra !== next.getExtra ||
        prev.getKey !== next.getKey
      ) {
        measures.clear()
        keys = new Array(items.length)
      }
      lanes = resolveLaneRange(options.lanes ?? 1, crossSize).count
      invalidate()
    },
    setItems(next) {
      if (next === items) return
      const nextKeys: (Key | undefined)[] = new Array(next.length)
      for (let i = 0; i < Math.min(next.length, items.length); i++) {
        if (next[i] === items[i]) nextKeys[i] = keys[i]
      }
      items = next
      keys = nextKeys
      invalidate()
    },
    setExhausted(value) {
      if (exhausted === value) return
      exhausted = value
      origin = 0
      invalidate()
    },
    setCrossSize(value) {
      crossSize = clampPixels(value)
      const count = resolveLaneRange(options.lanes ?? 1, crossSize).count
      if (count !== lanes) {
        lanes = count
        invalidate()
      }
    },

    get itemCount() {
      return items.length
    },
    get laneCount() {
      return lanes
    },
    get laneSize() {
      return size()
    },
    get direction() {
      return options.direction ?? 'vertical'
    },
    get placement() {
      return 'round-robin' as const
    },
    get looping() {
      return looping()
    },
    get complete() {
      return !looping()
    },
    get contentSize() {
      if (looping()) return Number.POSITIVE_INFINITY
      const s = size()
      let max = 0
      for (const strip of build()) {
        if (strip.count > 0) max = Math.max(max, endOf(strip, strip.count - 1, s) - padding())
      }
      return max + 2 * padding()
    },
    get placedSlots() {
      return !looping() && items.length > 0 ? { first: 0, last: items.length - 1 } : undefined
    },

    query(start, end) {
      const result: ItemRect[] = []
      for (let lane = 0; lane < lanes; lane++) result.push(...queryLane(lane, start, end))
      return result.sort((a, b) => a.slot - b.slot)
    },
    queryLane,
    getRect(slot) {
      if (!exists(slot)) return undefined
      const lane = mod(slot, lanes)
      const strip = build()[lane]
      return strip && strip.count > 0 ? rect(lane, (slot - lane) / lanes, size(), strip) : undefined
    },
    getLane(slot) {
      return exists(slot) ? mod(slot, lanes) : -1
    },
    getLaneSlots(lane) {
      if (looping() || lane < 0 || lane >= lanes) return []
      const result: number[] = []
      for (let slot = lane; slot < items.length; slot += lanes) result.push(slot)
      return result
    },
    rebase(position) {
      if (!looping() || !Number.isFinite(position)) return 0
      origin += position
      return position
    },
    evict() {
      return 0
    },
    [TERMS](slot: number): SlotTerms | undefined {
      if (!exists(slot)) return undefined
      const lane = mod(slot, lanes)
      const strip = build()[lane]
      if (!strip || strip.count === 0) return undefined
      const k = (slot - lane) / lanes
      const { count, a, b } = strip
      const q = Math.floor(k / count)
      const r = k - q * count
      const m = measure(mod(slot, items.length))
      return {
        lane,
        a: q * (a[count] as number) + (a[r] as number),
        b: q * (b[count] as number) + (b[r] as number) - origin,
        scale: mainScale(m.aspectRatio, vertical()),
        extra: m.extra,
      }
    },
  }

  validateLanes(options, warn)
  return layout
}
