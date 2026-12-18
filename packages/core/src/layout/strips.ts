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
  lane: number
  /** Number of entries per cycle (looping) or in total. */
  count: number
  /**
   * Prefix sums of the main-axis scale and of extra plus gap. They are built
   * lazily: entries `0..built` are valid, so the first screen of a long list
   * measures only the items it shows.
   */
  a: Float64Array
  b: Float64Array
  built: number
}

/** Entries measured at a time while extending a strip toward a position. */
const CHUNK = 32

/**
 * Round-robin lane layout: slot `s` goes to lane `s mod lanes`, so every lane
 * is an independent strip. Positions are computed, not stored: a looping lane
 * repeats with a fixed period, so any position, however far away, costs a
 * prefix-sum lookup. This lets lanes drift apart without bound while memory
 * stays flat.
 */
export function createStrips<T>(initialOptions: LayoutOptions<T>): Layout<T> & WithTerms {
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

  /** Entries of a lane: per cycle while looping, otherwise in total. */
  const countOf = (lane: number): number => {
    const n = items.length
    return looping() ? n / gcd(n, lanes) : Math.max(0, Math.ceil((n - lane) / lanes))
  }

  function build(): Strip[] {
    if (strips) return strips
    strips = Array.from({ length: lanes }, (_, lane) => ({
      lane,
      count: countOf(lane),
      a: new Float64Array(CHUNK + 1),
      b: new Float64Array(CHUNK + 1),
      built: 0,
    }))
    return strips
  }

  /** Makes the prefix sums valid up to entry `k` (at most `count`). */
  function extend(strip: Strip, k: number): void {
    const target = Math.min(k, strip.count)
    if (target <= strip.built) return
    if (target >= strip.a.length) {
      const capacity = Math.max(target + 1, strip.a.length * 2)
      const a = new Float64Array(capacity)
      const b = new Float64Array(capacity)
      a.set(strip.a.subarray(0, strip.built + 1))
      b.set(strip.b.subarray(0, strip.built + 1))
      strip.a = a
      strip.b = b
    }
    const { a, b } = strip
    const n = items.length
    const g = gap()
    const v = vertical()
    for (let i = strip.built; i < target; i++) {
      const m = measure(mod(strip.lane + i * lanes, n))
      a[i + 1] = (a[i] as number) + mainScale(m.aspectRatio, v)
      b[i + 1] = (b[i] as number) + m.extra + g
    }
    strip.built = target
  }

  /** Prefix sums of entry `k`, across cycles while looping. */
  function prefix(strip: Strip, k: number): [number, number] {
    const { count } = strip
    if (!looping()) {
      extend(strip, k)
      return [strip.a[k] as number, strip.b[k] as number]
    }
    const q = Math.floor(k / count)
    const r = k - q * count
    // Another cycle needs the length of a whole cycle.
    if (q !== 0) extend(strip, count)
    else extend(strip, r)
    const a = strip.a[r] as number
    const b = strip.b[r] as number
    return q === 0
      ? [a, b]
      : [q * (strip.a[count] as number) + a, q * (strip.b[count] as number) + b]
  }

  /** Measures entries of a lane until they reach past `position` or the lane ends. */
  function reach(strip: Strip, position: number, s: number): void {
    while (strip.built < strip.count && startOf(strip, strip.built, s) <= position) {
      extend(strip, strip.built + CHUNK)
    }
  }

  const invalidate = (): void => {
    strips = undefined
  }

  /** Main-axis start of the `k`-th entry of a lane. */
  function startOf(strip: Strip, k: number, s: number): number {
    const [a, b] = prefix(strip, k)
    return padding() + s * a + b - origin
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
    let loop = looping()
    const base = startOf(strip, 0, s)
    reach(strip, end, s)
    // A range within the first cycle needs only the entries measured so far.
    if (loop && start >= base && strip.built < strip.count) loop = false
    let lo = 0
    let hi = strip.built
    if (loop) {
      const period = startOf(strip, strip.count, s) - base
      if (!(period > 0)) return []
      // First entry that ends after `start`: binary search between two cycle bounds.
      lo = (Math.floor((start - base) / period) - 1) * strip.count
      hi = lo + 3 * strip.count
    }
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (endOf(strip, mid, s) > start) hi = mid
      else lo = mid + 1
    }
    const result: ItemRect[] = []
    for (let k = lo; result.length < MAX_RESULTS && (loop || k < strip.built); k++) {
      if (startOf(strip, k, s) >= end) break
      result.push(rect(lane, k, s, strip))
    }
    return result
  }

  /** True when an item may follow the last one placed, so the content size can still grow. */
  const growing = (): boolean => build().some((strip) => strip.built < strip.count)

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
        prev.rem !== next.rem ||
        prev.getKey !== next.getKey
      ) {
        measures.clear()
        keys = []
      }
      lanes = resolveLaneRange(options.lanes ?? 1, crossSize).count
      invalidate()
    },
    setItems(next) {
      if (next === items) return
      const prev = items
      const prevKeys = keys
      const wasLooping = looping()
      items = next
      keys = []
      // Appending to a list that does not loop keeps every measured entry:
      // lane `l` holds items `l, l + lanes, ...` whatever the length.
      const keep =
        strips !== undefined &&
        !wasLooping &&
        !looping() &&
        next.length >= prev.length &&
        strips.every((strip) => {
          for (let k = 0; k < strip.built; k++) {
            const index = strip.lane + k * lanes
            const key = prevKeys[index]
            if (next[index] === prev[index]) {
              if (key !== undefined) keys[index] = key
            } else if (key === undefined || keyOf(index) !== key) return false
          }
          return true
        })
      if (!keep) {
        invalidate()
        return
      }
      for (const strip of strips ?? []) strip.count = countOf(strip.lane)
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
      return !looping() && !growing()
    },
    get contentSize() {
      if (looping()) return Number.POSITIVE_INFINITY
      const s = size()
      let max = 0
      for (const strip of build()) {
        if (strip.built > 0) max = Math.max(max, endOf(strip, strip.built - 1, s) - padding())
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
      const [a, b] = prefix(strip, (slot - lane) / lanes)
      const m = measure(mod(slot, items.length))
      return {
        lane,
        a,
        b: b - origin,
        scale: mainScale(m.aspectRatio, vertical()),
        extra: m.extra,
      }
    },
  }

  validateLanes(options, warn)
  return layout
}
