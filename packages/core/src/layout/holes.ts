import { laneSize as laneSizeOf, resolveLaneRange } from './lanes.ts'
import type { Layout } from './layout.ts'
import { createWarn } from './measure.ts'
import { clampPixels } from './sizing.ts'
import type { WithTerms } from './terms.ts'
import type { ExtraContext, ItemRect, Key, LayoutOptions } from './types.ts'

type Engine<T> = Layout<T> & WithTerms

/** Internal: position of an item among the present items, or -1 for a missing one. */
export const POSITION: unique symbol = Symbol('laneflow.position')

export interface WithPosition {
  [POSITION](index: number): number
}

/** Lanes narrower than this many pixels show nothing useful. */
const MIN_LANE_SIZE = 1

/**
 * Wraps a layout engine so `null` and `undefined` entries of the items array
 * are skipped: they take no slot, no space and no gap, and the user's
 * callbacks never see them. The engine works on the present items only;
 * `index` in rects and in callbacks stays the index in the caller's array.
 *
 * Also warns when the lanes are too narrow to show anything.
 */
export function withHoles<T>(
  initialOptions: LayoutOptions<T>,
  create: (options: LayoutOptions<T>) => Engine<T>,
): Engine<T> & WithPosition {
  let options = initialOptions
  // Index in the caller's array of each present item, or undefined while none is missing.
  let origin: number[] | undefined
  let crossSize = 0
  const warn = createWarn(() => options)
  const at = (index: number): number => (origin ? (origin[index] as number) : index)

  // Wrapped callbacks keep their identity while the caller's do, so the
  // engine sees a sizing change only when there is one.
  const wrapped = new WeakMap<object, unknown>()
  function wrap<F extends (item: T, index: number, ...rest: never[]) => unknown>(fn: F): F
  function wrap<F extends (item: T, index: number, ...rest: never[]) => unknown>(
    fn: F | undefined,
  ): F | undefined
  function wrap<F extends (item: T, index: number, ...rest: never[]) => unknown>(
    fn: F | undefined,
  ): F | undefined {
    if (!fn) return fn
    let w = wrapped.get(fn) as F | undefined
    if (!w) {
      w = ((item: T, index: number, ...rest: never[]) => fn(item, at(index), ...rest)) as F
      wrapped.set(fn, w)
    }
    return w
  }
  const inner = (next: LayoutOptions<T>): LayoutOptions<T> => ({
    ...next,
    getKey: wrap<(item: T, index: number) => Key>(next.getKey),
    getAspectRatio: wrap<(item: T, index: number) => number>(next.getAspectRatio),
    getExtra: wrap<(item: T, index: number, context: ExtraContext) => number>(next.getExtra),
  })

  const engine = create(inner(options))

  let narrow = false
  /** Warns once per layout, so dragging a window narrower does not repeat it. */
  function checkLanes(): void {
    if (crossSize <= 0 || narrow) return
    const gap = clampPixels(options.gap ?? 16)
    const padding = clampPixels(options.padding ?? 0)
    const lanes = resolveLaneRange(options.lanes ?? 1, crossSize).count
    if (laneSizeOf(crossSize, lanes, gap, padding) >= MIN_LANE_SIZE) return
    narrow = true
    warn({
      code: 'lanes-too-narrow',
      message: `The container is ${crossSize}px across: too small for ${lanes} lane${lanes === 1 ? '' : 's'} with a ${gap}px gap and ${padding}px padding, so items are less than ${MIN_LANE_SIZE}px across. Use fewer lanes or breakpoints, or a smaller gap or padding.`,
    })
  }

  const fix = (rect: ItemRect | undefined): ItemRect | undefined => {
    if (rect && origin) rect.index = origin[rect.index] as number
    return rect
  }
  const fixAll = (rects: ItemRect[]): ItemRect[] => {
    if (origin) for (const rect of rects) rect.index = origin[rect.index] as number
    return rects
  }

  /** Binary search: the caller's indices of present items are sorted. */
  function positionOf(index: number): number {
    if (!origin)
      return Number.isInteger(index) && index >= 0 && index < engine.itemCount ? index : -1
    let lo = 0
    let hi = origin.length - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const value = origin[mid] as number
      if (value === index) return mid
      if (value < index) lo = mid + 1
      else hi = mid - 1
    }
    return -1
  }

  // Everything else is the engine's own: its getters and methods read no `this`.
  const layout: Engine<T> & WithPosition = Object.assign(Object.create(engine), {
    setOptions(next: LayoutOptions<T>) {
      options = next
      engine.setOptions(inner(next))
      checkLanes()
    },
    setItems(next: readonly T[]) {
      // This looks at every item on each change. `includes` does it natively,
      // where a callback per item would cost milliseconds on long lists.
      // (`includes(undefined)` also finds the gaps of sparse arrays.)
      const missing =
        next.includes(null as T) || next.includes(undefined as T)
          ? next.findIndex((item) => item == null)
          : -1
      if (missing < 0) {
        origin = undefined
        engine.setItems(next)
        return
      }
      warn({
        code: 'invalid-item',
        index: missing,
        message: `The item at index ${missing} is ${String(next[missing])}; skipping it. Remove empty entries from the items.`,
      })
      const map: number[] = []
      next.forEach((item, i) => {
        if (item != null) map.push(i)
      })
      // Set before the engine reads keys of the new items.
      origin = map
      engine.setItems(map.map((i) => next[i] as T))
    },
    setCrossSize(size: number) {
      crossSize = clampPixels(size)
      engine.setCrossSize(size)
      checkLanes()
    },
    query: (start: number, end: number) => fixAll(engine.query(start, end)),
    getRect: (slot: number) => fix(engine.getRect(slot)),
    queryLane: (lane: number, start: number, end: number) =>
      fixAll(engine.queryLane(lane, start, end)),
    [POSITION]: positionOf,
  })
  checkLanes()
  return layout
}
