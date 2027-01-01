import { createDrift, type DriftOptions, isUniform, type Motion, offsetAt } from '../drift/drift.ts'
import {
  createImpressionTracker,
  type Impression,
  type ImpressionOptions,
  type Sighting,
} from '../impressions/impressions.ts'
import { isDev } from '../layout/env.ts'
import { POSITION, type WithPosition } from '../layout/holes.ts'
import { createLayout, type Layout } from '../layout/layout.ts'
import type { ItemRect, Key, LayoutOptions, LayoutWarning } from '../layout/types.ts'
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
  /**
   * True on the first call for a server-rendered cell that the runtime took
   * over: its markup is already there, so attach behavior instead of replacing it.
   */
  hydrating: boolean
}

/** A reading position: the first visible item and its offset from the start of the viewport. */
export interface FlowAnchor {
  key: Key
  /** Pixels from the start of the viewport to the start of the item; negative when cut off. */
  offset: number
}

/** Texts for `announce`. Each one replaces the English default. */
export interface Announcements {
  /** Default "Loading more items". */
  loading?: string | undefined
  /** Default `${count} items loaded`. */
  loaded?: ((count: number) => string) | undefined
  /** Default "End of list". */
  end?: string | undefined
  /** Default "Could not load more items". */
  failed?: string | undefined
}

/** Flows, or their root elements, that have a ready-made pause button, set by `createPauseButton`. */
export const pauseControls: WeakMap<object, HTMLElement> = new WeakMap()

/** What `onEndReached` receives. */
export interface EndReachedContext {
  /** Aborted when the items are replaced, the source is exhausted or the flow is destroyed. */
  signal: AbortSignal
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
  onEndReached?: ((context: EndReachedContext) => unknown) | undefined
  /**
   * Lets lanes move on their own. `true` uses the defaults. Lanes with
   * different speeds use round-robin placement, so they can drift apart
   * without bound.
   */
  drift?: DriftOptions | boolean | undefined
  /** Accessible name of the feed, such as "Products". */
  label?: string | undefined
  /** Accessible name of each item, such as its title. Applied when an item renders. */
  getLabel?: ((item: T, index: number) => string | undefined) | undefined
  /**
   * Announces loading, loaded items, the end of the list and failed requests
   * in a polite live region. `true` uses English texts. Off by default.
   */
  announce?: boolean | Announcements | undefined
  /** Called once per visible period when an item has been seen long enough. */
  onImpression?: ((impression: Impression<T>) => void) | undefined
  /** Thresholds for `onImpression`. */
  impressions?: ImpressionOptions | undefined
  /** Reading position to show on creation, from `getAnchor()`. Ignored if the key is not loaded. */
  initialAnchor?: FlowAnchor | undefined
  /**
   * Takes over server-rendered items inside `root` (default `true`). Bindings
   * whose framework owns the server markup set it to `false`.
   */
  hydrate?: boolean | undefined
}

/** Where `scrollTo` puts the item. */
export type ScrollAlign = 'start' | 'center' | 'end' | 'nearest'

export interface ScrollToItemOptions {
  /** Default `'start'`. */
  align?: ScrollAlign | undefined
  /** Default `'instant'`. `'smooth'` falls back to instant under reduced motion. */
  behavior?: 'instant' | 'smooth' | undefined
}

/** What the flow is showing, for tools such as the debug overlay. */
export interface FlowSnapshot {
  /** The element the flow renders into. */
  root: HTMLElement
  direction: 'vertical' | 'horizontal'
  laneCount: number
  laneSize: number
  gap: number
  padding: number
  /** Scroll position and size of the viewport along the main axis. */
  viewStart: number
  viewSize: number
  overscan: number
  /** Mounted cells with their rect and lane offset; main position in content = rect start + shift + offset. */
  cells: Array<{ el: HTMLElement; rect: ItemRect; offset: number; start: number }>
}

export interface LaneFlow<T> {
  /** Changes some options; the rest keep their values. */
  update(options: Partial<LaneFlowOptions<T>>): void
  /** The layout engine, for reading positions. */
  readonly layout: Layout<T>
  /** Pauses drift until `resume` is called, regardless of user input. */
  pause(): void
  /** Resumes drift paused with `pause`, easing in from rest. */
  resume(): void
  /** True while drift is paused with `pause`. */
  readonly paused: boolean
  /**
   * Brings an item into view, found by key or index. Returns false, and
   * leaves the position unchanged, if no loaded item matches.
   */
  scrollTo(target: { key: Key } | { index: number }, options?: ScrollToItemOptions): boolean
  /** The reading position, to restore later with `initialAnchor`; `undefined` if nothing is visible. */
  getAnchor(): FlowAnchor | undefined
  /** Describes what the flow is showing right now. */
  inspect(): FlowSnapshot
  /** Removes all cells and listeners and restores the element's style. */
  destroy(): void
}

interface Cell<T> {
  el: HTMLElement
  item: T
  rect: ItemRect
  /** A loop repetition hidden from assistive technology and the tab order. */
  hidden?: boolean
  /** Server element on its first render. */
  hydrating?: boolean
  /** The transform last written, to skip writes that change nothing. */
  transform?: string
  /** The size last written, as `width,height`. */
  box?: string
  /** Compositor engine: the running drift animation and the motion it follows. */
  motion?:
    | {
        animation: Animation
        version: number
        base: number
        cross: number
        lane: number
        start: number
      }
    | undefined
}

/**
 * Bound for positions while looping. Large enough that users never reach an
 * edge between rebases, small enough for every browser's limits.
 */
const SPAN = 1_000_000
/**
 * Size of the own scroller's area while looping, in viewports. Small enough
 * that the native scrollbar's thumb moves the content at a usable pace,
 * large enough that wheel and touch gestures rarely reach an edge.
 */
const SPAN_VIEWS = 50
/**
 * Share of the area at either edge where the scroll position is moved back
 * to the middle once scrolling ends. Elsewhere it stays where the user left
 * it, so the scrollbar's thumb does not jump.
 */
const EDGE = 1 / 8
/** True where the browser reports the end of scrolling with `scrollend`. */
const hasScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window
/** Scroll idle time in ms before the coordinate space may be rebased, without `scrollend`. */
const IDLE = 150
/** Items kept mounted after the last visible one, for screen reader browse mode. */
const READ_AHEAD = 5

const LAYOUT_KEYS = [
  'getKey',
  'getAspectRatio',
  'getExtra',
  'rem',
  'lanes',
  'gap',
  'padding',
  'direction',
  'loop',
  'placement',
  'onWarning',
]

const now = (): number => performance.now()

/**
 * Renders a flow into `root`. With the `self` scroller, `root` fills its
 * nearest positioned ancestor and scrolls; with `window`, it is part of the
 * page and grows with its content.
 */
export function createLaneFlow<T>(root: HTMLElement, initial: LaneFlowOptions<T>): LaneFlow<T> {
  let o = initial
  const driftOptions = (): DriftOptions | undefined =>
    o.drift === true ? {} : o.drift === false ? undefined : o.drift
  const ignoringInput = (): boolean | undefined => driftOptions()?.ignoreInput
  const placement = (): LaneFlowOptions<T>['placement'] =>
    o.placement ?? (isUniform(driftOptions()) ? 'balanced' : 'round-robin')
  // Root font size, for extras in rem; kept current by a probe below.
  let rem = parseFloat(getComputedStyle(root.ownerDocument.documentElement).fontSize) || 16
  const layoutOptions = (): LayoutOptions<T> => ({
    ...o,
    placement: placement(),
    rem: o.rem ?? rem,
  })
  let layout = createLayout<T>(layoutOptions())
  /** Slot of the item at `index` in the first cycle, or -1 for a missing (`null`) entry. */
  const slotOfIndex = (index: number): number =>
    (layout as Layout<T> & WithPosition)[POSITION](index)
  /** Key of the item at `index`, or `undefined` for a missing entry. */
  const keyAt = (items: readonly T[], index: number): Key | undefined => {
    const item = items[index]
    return item == null ? undefined : o.getKey(item, index)
  }
  const drift = createDrift()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let animation = 0
  let expected = Number.NaN
  // Server-rendered markup (see `@laneflow/core/server`) is taken over without a shift.
  const content =
    (initial.hydrate !== false &&
      root.querySelector<HTMLElement>(':scope > [data-laneflow-content]')) ||
    root.ownerDocument.createElement('div')
  const server = new Map<number, HTMLElement>()
  for (const el of content.querySelectorAll<HTMLElement>(':scope > [data-laneflow-slot]')) {
    server.set(Number(el.dataset.laneflowSlot), el)
  }
  const rootStyle = root.style.cssText
  const style = content.style
  let cells = new Map<number, Cell<T>>()
  // Reused every frame, so steady drift allocates as little as possible.
  let spare = new Map<number, Cell<T>>()
  const slotBuffer: number[] = []
  const exposed = new Set<number>()
  let rendering = false
  const slotOf = new WeakMap<Element, number>()
  let pending = false
  let focusing: number | undefined
  const tracker = createImpressionTracker<T>(
    () => o.impressions,
    (impression) => o.onImpression?.(impression),
  )
  let sightings: Sighting<T>[] = []
  let impressionTimer: ReturnType<typeof setTimeout> | undefined
  let shift = 0
  // A pointer is down on the flow, maybe dragging the scrollbar's thumb.
  let pressed = false
  let crossSize = -1
  let frame = 0
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  let requestedFor: Key | null | undefined
  let win = false
  let unbind = (): void => {}
  let request: AbortController | undefined
  let loopWarned = false
  let keyWarned = false

  /** Warns once if looping is enabled but can never start. */
  function checkLoop(): void {
    if (loopWarned || !o.loop || o.exhausted || o.onEndReached) return
    loopWarned = true
    warn('loop-not-exhausted', 'Looping starts once `exhausted` is true.')
  }

  /** Warns once if another item in reach has the same key: it would share its size and focus. */
  function checkKey({ key, index }: ItemRect, rects: ItemRect[]): void {
    if (keyWarned || !(o.onWarning || isDev())) return
    const other = rects.find((rect) => rect.key === key && rect.index !== index)
    if (!other) return
    keyWarned = true
    warn(
      'duplicate-key',
      `The items at index ${other.index} and ${index} have the same key "${String(key)}". Keys must be unique.`,
    )
  }

  function warn(code: LayoutWarning['code'], message: string): void {
    if (o.onWarning) o.onWarning({ code, message })
    else if (isDev()) console.warn(`[laneflow] ${message}`)
  }

  const vertical = (): boolean => layout.direction === 'vertical'
  // The own scroller's size and position, read once and kept until a resize
  // or scroll event says otherwise. While drift animations run, every layout
  // read would first update their styles.
  let sizes: { view: number; cross: number } | undefined
  let scrolled: number | undefined
  // In right-to-left pages the x axis is mirrored: `x` counts from the right.
  let flip = 1
  // While the flow has no box (`display: none`, a collapsed panel), it keeps
  // its last size, and this is the position it returns to.
  let parked: number | undefined
  let lastPos = 0
  const measure = (): { view: number; cross: number } => {
    sizes ??= vertical()
      ? { view: root.clientHeight, cross: root.clientWidth }
      : { view: root.clientWidth, cross: root.clientHeight }
    return sizes
  }
  const viewSize = (): number =>
    parked !== undefined ? lastView : win ? innerHeight : measure().view
  const getPos = (): number => {
    if (parked !== undefined) return parked
    if (win) return -root.getBoundingClientRect().top
    scrolled ??= vertical() ? root.scrollTop : root.scrollLeft * flip
    return scrolled
  }
  const setPos = (pos: number): void => {
    if (parked !== undefined) {
      parked = pos
      return
    }
    expected = pos
    scrolled = undefined
    if (win) scrollTo(scrollX, scrollY + pos - getPos())
    else if (vertical()) root.scrollTop = pos
    else root.scrollLeft = pos * flip
  }
  const mainStart = (r: ItemRect): number => (vertical() ? r.y : r.x)
  const mainSize = (r: ItemRect): number => (vertical() ? r.height : r.width)
  /** Main-axis position of a rect inside the content element. */
  const domStart = (r: ItemRect): number => mainStart(r) + shift + drift.offset(r.lane)
  /** The focused element, also when the flow is inside a shadow tree. */
  const focusedElement = (): Element | null =>
    (root.getRootNode() as Document | ShadowRoot).activeElement ?? null
  /** The shadow host around `node`, if any. */
  const hostOf = (node: Node): Element | undefined => (node.getRootNode() as ShadowRoot).host
  /** True if `node` comes after the flow in document order, also from inside a shadow tree. */
  const follows = (node: Node): boolean => {
    let from: Node = root
    for (let up = hostOf(from); up && !from.getRootNode().contains(node); up = hostOf(from))
      from = up
    return !!(from.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)
  }
  const uniform = (): boolean => isUniform(driftOptions())

  function configureDrift(): void {
    catchUp()
    drift.configure(driftOptions(), layout.laneCount, motion.matches)
    animate()
  }

  // While drift rests (idle delay, holds), a timer replaces the frame loop:
  // nothing moves, so there is nothing to render.
  let sleep: ReturnType<typeof setTimeout> | undefined

  function animate(): void {
    if (sleep !== undefined) {
      clearTimeout(sleep)
      sleep = undefined
    }
    if (parked !== undefined) return
    if (compositing()) {
      // The motion changed: every cell needs a new animation.
      motionVersion++
      if (animation && !driving) cancelAnimationFrame(animation)
      if (!animation || !driving) animation = requestAnimationFrame(pump)
      return
    }
    if (driving) {
      // Switching to the frame loop: continue from where the animations are.
      catchUp()
      driving = false
    }
    if (!animation && drift.enabled && !drift.paused) animation = requestAnimationFrame(tick)
  }

  // --- Compositor engine ----------------------------------------------------
  // Cells get Web Animations that run the drift ahead of time, so the
  // compositor moves them without main-thread frames. A slow pump mounts and
  // releases cells; every motion change (input, holds, pause, layout) gives
  // the cells new animations from the current offsets.
  let motionVersion = 0
  // The motion and content end the cells' animations were made for.
  let horizon = { version: -1, hit: Number.POSITIVE_INFINITY }
  /** How far ahead each animation runs, in ms; renewed halfway. */
  const HORIZON = 20_000
  /** Animations start this long before drift leaves rest, in ms. */
  const LEAD = 600
  // True while cells carry animations, so offsets must be read from the clock.
  let driving = false
  let lastView = Number.POSITIVE_INFINITY
  const compositing = (): boolean =>
    (driftOptions()?.engine ?? 'compositor') === 'compositor' &&
    drift.enabled &&
    typeof root.animate === 'function' &&
    // Faster than a viewport per pump, mounting could not keep up. The size
    // is the one the last render read; reading it here could force layout.
    (fastest() * pumpInterval()) / 1000 <= lastView

  /** Full speed of the fastest lane, in pixels per second. */
  function fastest(): number {
    const options = driftOptions()
    const base = Math.abs(Number.isFinite(options?.speed) ? (options?.speed as number) : 30)
    const factors = options?.lanes?.length ? options.lanes : [1]
    return base * Math.max(...factors.map((f) => (Number.isFinite(f) ? Math.abs(f) : 0)))
  }

  /** Brings drift offsets to now, which frames would have done. */
  function catchUp(): void {
    if (!driving || !Number.isNaN(hiddenAt)) return
    // The time of the frame on screen, so input stops lanes where they are seen.
    const t = (root.ownerDocument.timeline.currentTime as number | null) ?? now()
    drift.sync(t)
    drift.advance(t)
    clampLanes()
  }

  /** Moves the layout origin to `target`, forgets slots far from it, and returns the distance. */
  function moveOrigin(target: number): number {
    const delta = layout.rebase(target)
    layout.evict(target - delta - SPAN / 4, target - delta + SPAN / 4)
    return delta
  }

  /**
   * Balanced layouts place every slot between the lanes' views; folding the
   * shared drift into the layout origin keeps that range small.
   */
  function foldDrift(): boolean {
    const offset = drift.offset(0)
    if (!layout.looping || layout.placement !== 'balanced' || Math.abs(offset) <= SPAN / 8)
      return false
    drift.shift(moveOrigin(getPos() - shift - offset))
    return true
  }

  /** Without looping, lanes stop where their content ends. */
  function clampLanes(): void {
    if (layout.looping) return
    const start = getPos() - shift
    const end = start + viewSize()
    for (let lane = 0; lane < layout.laneCount; lane++) {
      drift.clamp(lane, end - layout.contentSize, start)
    }
  }

  /** Milliseconds between pump runs. */
  const pumpInterval = (): number => (o.onImpression ? 250 : 500)

  /**
   * Extra distance to keep mounted while the compositor drives: what the
   * fastest lane covers until the next pump, and as much again for a main
   * thread that is busy when the pump is due.
   */
  const driftReach = (): number => (driving ? (fastest() * pumpInterval() * 2) / 1000 : 0)

  function pump(): void {
    animation = 0
    if (parked !== undefined) return
    if (!compositing()) {
      // The engine changed: the frame loop takes over from here.
      catchUp()
      render()
      animate()
      return
    }
    driving = true
    catchUp()
    checkPauseControl(now())
    if (foldDrift()) motionVersion++
    render()
    const t = now()
    const m = drift.motion()
    const moving = m !== undefined && m.restUntil - LEAD <= t
    let wait: number
    if (!m) wait = drift.restingUntil(t) - t
    else if (m.restUntil - LEAD > t) wait = m.restUntil - LEAD - t
    else wait = pumpInterval()
    if (Number.isFinite(wait)) {
      sleep = setTimeout(
        () => {
          sleep = undefined
          if (animation) return
          // In motion at once: waiting for a frame costs time on a busy main
          // thread. After rest in a frame, because the document's clock stands
          // still while nothing moves (Firefox); in a hidden tab in its next one.
          if (moving && !root.ownerDocument.hidden) pump()
          else animation = requestAnimationFrame(pump)
        },
        Math.max(wait, 16),
      )
    }
  }

  /** Keyframe times for one lane: the horizon, the ease-in, and where the lane stops. */
  function laneTimes(m: Motion, lane: number, min: number, max: number, start: number): number[] {
    const end = start + HORIZON
    const times = [start]
    for (let i = 0; i <= 16; i++) {
      const at = m.restUntil + (m.easing * i) / 16
      if (at > start && at < end) times.push(at)
    }
    const at = laneHit(m, lane, min, max, start)
    if (at < end) times.push(at)
    times.push(end)
    return times.sort((a, b) => a - b)
  }

  /** When a lane of a non-looping flow reaches the end of its content at full speed. */
  function laneHit(m: Motion, lane: number, min: number, max: number, start: number): number {
    const at = endTime(m, lane, min, max)
    return at > Math.max(start, m.restUntil + m.easing) ? at : Number.POSITIVE_INFINITY
  }

  /** When a lane of a non-looping flow reaches its content's end at full speed, also if past. */
  function endTime(m: Motion, lane: number, min: number, max: number): number {
    const v = (m.speeds[lane] ?? 0) / 1000
    if (layout.looping || v === 0) return Number.POSITIVE_INFINITY
    const bound = v > 0 ? min : max
    return m.restUntil + m.easing / 2 + ((m.anchor[lane] ?? 0) - bound) / v
  }

  // Animations keep their clock in a hidden tab or a hidden flow; drift
  // continues where it stopped instead, like the frame loop, which does not
  // run while hidden.
  let hiddenAt = Number.NaN
  const unseen = (): boolean => root.ownerDocument.hidden || parked !== undefined
  function onVisibility(): void {
    if (unseen()) {
      if (!driving || !Number.isNaN(hiddenAt)) return
      catchUp()
      hiddenAt = now()
    } else {
      if (!Number.isNaN(hiddenAt)) {
        drift.sync(hiddenAt)
        drift.restart(now())
        hiddenAt = Number.NaN
      }
      animate()
    }
  }

  /** Keeps position, layout and drift while the flow has no box, and returns to them after. */
  function park(cross: number): void {
    if (cross <= 0 === (parked !== undefined) || crossSize <= 0) return
    if (cross <= 0) {
      parked = lastPos
    } else {
      const pos = parked as number
      parked = undefined
      // Browsers may forget the scroll position of an element without a box.
      if (!win && Math.abs(getPos() - pos) > 1) setPos(pos)
    }
    onVisibility()
  }

  /** Gives every mounted cell an animation along the current motion. */
  function animateCells(scroll: number, view: number): void {
    const m = driving && compositing() ? drift.motion() : undefined
    const t = now()
    if (!m || m.restUntil - LEAD > t) {
      // At rest the static positions are right; animations start shortly before motion.
      for (const cell of cells.values()) stopMotion(cell, true)
      if (!m) driving = compositing() && driving
      return
    }
    // From the render's own read: a read after its writes would force layout.
    const pos = scroll - shift
    const min = pos + view - layout.contentSize
    const max = pos
    // Without looping, the content's end matters only to a lane that reaches
    // it within an animation's span. The content size is an estimate that
    // changes as items are measured, so only a different end time counts.
    let hit = Number.POSITIVE_INFINITY
    if (!layout.looping) {
      for (let lane = 0; lane < layout.laneCount; lane++) {
        hit = Math.min(hit, endTime(m, lane, min, max))
      }
    }
    const near = (time: number): boolean => time < t + HORIZON
    const bounds =
      (near(hit) || near(horizon.hit)) && !(Math.abs(hit - horizon.hit) < 50 || hit === horizon.hit)
    if (horizon.version !== motionVersion || bounds) {
      motionVersion++
      horizon = { version: motionVersion, hit }
    }
    const start = t
    const v = vertical()
    const lanes: number[][] = []
    for (const cell of cells.values()) {
      const { rect } = cell
      const base = mainStart(rect) + shift
      const cross = snap(v ? rect.x : rect.y)
      const motion = cell.motion
      // A cell that moved in the layout needs new keyframes too. Animations
      // are renewed halfway through, staggered by slot so that not every
      // cell is renewed in the same task.
      if (
        motion &&
        motion.version === horizon.version &&
        motion.base === base &&
        motion.cross === cross &&
        motion.lane === rect.lane &&
        t < motion.start + HORIZON / 2 + (Math.abs(rect.slot) % 8) * 1000
      )
        continue
      stopMotion(cell)
      let times = lanes[rect.lane]
      if (!times) {
        times = laneTimes(m, rect.lane, min, max, start)
        lanes[rect.lane] = times
      }
      const frames = times.map((at) => {
        let offset = offsetAt(m, rect.lane, at)
        if (!layout.looping) offset = Math.min(Math.max(offset, min), max)
        const main = base + offset
        return {
          offset: (at - start) / HORIZON,
          transform: `translate(${(v ? cross : main) * flip}px,${v ? main : cross}px)`,
        }
      })
      const animation = cell.el.animate(frames, { duration: HORIZON, fill: 'both' })
      // The document timeline counts from the same origin as performance.now().
      animation.startTime = start
      cell.motion = { animation, version: horizon.version, base, cross, lane: rect.lane, start }
    }
  }

  /** Cancels a cell's drift animation; `restore` writes its current position in its place. */
  function stopMotion(cell: Cell<T>, restore = false): void {
    if (!cell.motion) return
    cell.motion.animation.cancel()
    cell.motion = undefined
    if (restore) position(cell, cell.rect)
  }

  /** Continues the frame loop now, or sleeps until drift can move again. */
  function next(): void {
    const wait = drift.restingUntil(now()) - now()
    if (wait <= 50) animate()
    else if (Number.isFinite(wait)) {
      sleep = setTimeout(() => {
        sleep = undefined
        animate()
      }, wait)
    }
    // Infinite: a hold without a time limit; its end calls `animate`.
  }

  function tick(time: number): void {
    animation = 0
    if (parked !== undefined) return
    const moving = drift.advance(time)
    checkPauseControl(time)
    foldDrift()
    clampLanes()
    render()
    if (moving) next()
  }

  // Development check that users can pause drift (WCAG 2.2.2).
  let movingSince = Number.NaN
  let pauseChecked = false
  function checkPauseControl(time: number): void {
    if (pauseChecked) return
    if (drift.restingUntil(time) > time) {
      movingSince = Number.NaN
      return
    }
    if (Number.isNaN(movingSince)) movingSince = time
    if (time - movingSince < 5000) return
    pauseChecked = true
    if ((driftOptions()?.pauseControl ?? 'auto') !== 'auto') return
    const button = pauseControls.get(api) ?? pauseControls.get(root)
    if (!button) {
      warn(
        'no-pause-control',
        "Drift moves for more than five seconds, but users cannot pause it (WCAG 2.2.2). Add `createPauseButton`, or set `drift.pauseControl` to 'custom' or 'none'.",
      )
    } else if (button.isConnected && follows(button)) {
      warn(
        'pause-control-after-feed',
        'Place the pause button before the feed, so users reach it before the moving content.',
      )
    }
  }

  const interact = (): void => {
    catchUp()
    if (ignoringInput()) return
    drift.interact(now())
    animate()
  }
  const hold =
    (reason: 'hover' | 'focus' | 'pointer', active: boolean | ((e: Event) => boolean)) =>
    (event: Event): void => {
      if (reason === 'hover' && (event as PointerEvent).pointerType !== 'mouse') return
      if (ignoringInput()) return
      catchUp()
      drift.hold(reason, typeof active === 'boolean' ? active : active(event), now())
      animate()
    }
  // Browsers also send pointer moves when content moves under a resting
  // cursor; only a changed position is activity.
  let pointerAt = ''
  const hover = hold('hover', true)
  function onPointerMove(event: Event): void {
    const e = event as PointerEvent
    if (e.pointerType !== 'mouse') return
    const at = `${e.screenX},${e.screenY}`
    if (at === pointerAt) return
    pointerAt = at
    hover(event)
  }

  function schedule(): void {
    if (!frame) frame = requestAnimationFrame(render)
  }

  function onScroll(): void {
    scrolled = undefined
    // Scrolling that laneflow did not cause is user input.
    if (!(Math.abs(getPos() - expected) <= 1)) interact()
    expected = Number.NaN
    render()
    // Browsers without `scrollend` get a timer that guesses the end.
    if (!hasScrollEnd) {
      clearTimeout(idleTimer)
      idleTimer = setTimeout(rebase, IDLE)
    }
  }

  function bind(): void {
    win = o.scroller === 'window'
    if (win && !vertical()) {
      win = false
      warn(
        'unsupported-scroller',
        "The 'window' scroller supports vertical lanes only; falling back to 'self'.",
      )
    }
    root.style.cssText = rootStyle
    flip = getComputedStyle(root).direction === 'rtl' ? -1 : 1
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
    sizes = undefined
    scrolled = undefined
    const observer = new ResizeObserver(() => {
      sizes = undefined
      scrolled = undefined
      schedule()
    })
    observer.observe(root)
    if (win) observer.observe(root.ownerDocument.documentElement)
    target.addEventListener('scroll', onScroll, { passive: true })
    if (hasScrollEnd) target.addEventListener('scrollend', rebase, { passive: true })
    if (win) addEventListener('resize', schedule)
    const wheel =
      vertical() || o.wheel === 'native' ? undefined : createWheelHandler(root, o.wheel, flip)
    if (wheel) root.addEventListener('wheel', wheel, { passive: false })
    const holdPointer = hold('pointer', true)
    const releasePointer = hold('pointer', false)
    const press = (event: Event): void => {
      pressed = true
      holdPointer(event)
    }
    const release = (event: Event): void => {
      if (!pressed) return
      pressed = false
      releasePointer(event)
      // A rebase skipped during a scrollbar drag happens now.
      rebase()
    }
    const listeners: Array<[EventTarget, string, (event: Event) => void]> = [
      [root, 'pointerdown', press],
      [window, 'pointerup', release],
      [window, 'pointercancel', release],
      [root, 'pointerenter', hold('hover', true)],
      [root, 'pointerleave', hold('hover', false)],
      // Movement keeps a hover hold alive; a parked cursor lets it expire.
      [root, 'pointermove', onPointerMove],
      [root, 'focusin', hold('focus', true)],
      [
        root,
        'focusout',
        hold('focus', (e) => root.contains((e as FocusEvent).relatedTarget as Node)),
      ],
      [root, 'wheel', interact],
      [root, 'keydown', interact],
      [root, 'focusin', onFocus],
      [motion, 'change', configureDrift],
      [root.ownerDocument, 'visibilitychange', track],
      [root.ownerDocument, 'visibilitychange', onVisibility],
    ]
    for (const [t, type, fn] of listeners) t.addEventListener(type, fn, { passive: true })
    root.addEventListener('keydown', onKey)
    unbind = () => {
      pressed = false
      observer.disconnect()
      target.removeEventListener('scroll', onScroll)
      target.removeEventListener('scrollend', rebase)
      removeEventListener('resize', schedule)
      if (wheel) root.removeEventListener('wheel', wheel)
      for (const [t, type, fn] of listeners) t.removeEventListener(type, fn)
      root.removeEventListener('keydown', onKey)
    }
  }

  /**
   * Runs a change that moves items, keeping the item that starts closest to
   * the start of the viewport in place.
   */
  function relayout(change: () => void): void {
    const { anchor, offset } = firstVisible()
    catchUp()
    change()
    drift.configure(driftOptions(), layout.laneCount, motion.matches)
    const rect = anchor && layout.getRect(anchor.rect.slot)
    resize()
    if (rect) setPos(domStart(rect) - offset)
    render()
  }

  /** The mounted cell that starts closest to the start of the viewport, and its offset. */
  function firstVisible(): { anchor: Cell<T> | undefined; offset: number } {
    const pos = getPos()
    let anchor: Cell<T> | undefined
    let best = Number.POSITIVE_INFINITY
    for (const cell of cells.values()) {
      const start = domStart(cell.rect)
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
    return { anchor, offset: anchor ? domStart(anchor.rect) - pos : 0 }
  }

  /**
   * Slot that shows the item with `key`, in the cycle nearest to `near`, or
   * `undefined` if no item has that key. `hint` is checked first.
   */
  function slotOfKey(key: Key, hint: number, near: number): number | undefined {
    const n = layout.itemCount
    if (n === 0) return undefined
    let index = keyAt(o.items, hint) === key ? hint : -1
    if (index < 0) index = o.items.findIndex((_, i) => keyAt(o.items, i) === key)
    const slot = index < 0 ? -1 : slotOfIndex(index)
    if (slot < 0) return undefined
    return layout.looping ? slot + n * Math.round((near - slot) / n) : slot
  }

  /** Puts the item with `key` at `offset` from the start of the viewport; false if it is not loaded. */
  function restore(key: Key, offset: number, hint: number, near: number): boolean {
    const slot = slotOfKey(key, hint, near)
    const rect = slot === undefined ? undefined : layout.getRect(slot)
    if (!rect) return false
    // Place what the view will show, so the content is tall enough for the
    // position: the estimated size of unplaced items could cut it short.
    const start = mainStart(rect) - offset
    layout.query(start, start + viewSize())
    resize()
    setPos(domStart(rect) - offset)
    return true
  }

  /** Sizes the scrollable content and keeps the view in place when the shift changes. */
  function resize(): void {
    const looping = layout.looping
    const span = loopSpan()
    const next = looping && !win ? span / 2 : 0
    const size = `${looping ? span : layout.contentSize}px`
    const axis = vertical() ? 'height' : 'width'
    // Read before the size changes: a smaller area can clamp the position.
    const pos = next !== shift ? getPos() : 0
    if (style[axis] !== size) {
      style[axis] = size
      // A shorter content can move the scroll position.
      scrolled = undefined
    }
    if (next !== shift) {
      let start = pos - shift
      if (looping && !win && Math.abs(start) > span * (0.5 - EDGE)) {
        // The view lies outside the new area's middle: move the origin to it.
        start -= moveOrigin(start - (layout.placement === 'balanced' ? drift.offset(0) : 0))
        schedule()
      }
      setPos(start + next)
      shift = next
    }
  }

  /** Size of the scrollable area while looping. */
  function loopSpan(): number {
    if (win) return SPAN
    const view = viewSize()
    return view > 0 ? Math.min(SPAN, Math.round(view * SPAN_VIEWS)) : SPAN
  }

  function render(): void {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    catchUp()
    const v = vertical()
    let cross = win ? (v ? root.clientWidth : root.clientHeight) : measure().cross
    park(cross)
    if (parked !== undefined) cross = crossSize
    if (cross !== crossSize) {
      crossSize = cross
      relayout(() => layout.setCrossSize(cross))
      return
    }
    const view = viewSize()
    lastView = view
    const overscan = (o.overscan ?? 400) + driftReach()
    // Read once, before any write in this frame: a read after a write forces layout.
    const pos = getPos()
    lastPos = pos
    const startShift = shift
    const start = pos - shift
    const end = start + view
    const from = start - overscan
    const to = end + overscan
    let rects: ItemRect[]
    if (uniform()) {
      const offset = drift.offset(0)
      rects = layout.query(from - offset, to - offset)
    } else {
      rects = []
      for (let lane = 0; lane < layout.laneCount; lane++) {
        const offset = drift.offset(lane)
        rects.push(...layout.queryLane(lane, from - offset, to - offset))
      }
    }
    // Screen readers in browse mode read ahead without moving focus: keep
    // the next items in reading order after the last visible one mounted.
    let lastVisible = Number.NEGATIVE_INFINITY
    for (const rect of rects) {
      const s = mainStart(rect) + drift.offset(rect.lane)
      if (rect.slot > lastVisible && s < end && s + mainSize(rect) > start) lastVisible = rect.slot
    }
    if (lastVisible > Number.NEGATIVE_INFINITY) {
      for (let slot = lastVisible + 1; slot <= lastVisible + READ_AHEAD; slot++) {
        if (rects.some((rect) => rect.slot === slot)) continue
        const rect = layout.getRect(slot)
        if (rect) rects.push(rect)
      }
    }
    // A render callback that updates the flow renders in the next frame,
    // so the reused collections are never in use twice.
    if (rendering) {
      schedule()
      return
    }
    rendering = true
    const next = spare
    try {
      next.clear()
      for (const rect of rects) {
        const item = o.items[rect.index] as T
        let cell = cells.get(rect.slot)
        cells.delete(rect.slot)
        if (cell && cell.rect.key !== rect.key) {
          drop(cell)
          cell = undefined
        }
        let adopted = !cell && server.get(rect.slot)
        if (adopted) {
          server.delete(rect.slot)
          const key = adopted.dataset.laneflowKey
          if (key !== undefined && key !== String(rect.key)) {
            warn(
              'hydration-mismatch',
              `Server item "${key}" at position ${rect.index + 1} does not match the client item "${String(rect.key)}"; it was rendered again.`,
            )
            adopted.remove()
            adopted = false
          }
        }
        if (adopted) {
          slotOf.set(adopted, rect.slot)
          cell = { el: adopted, item, rect: { ...rect, width: -1 }, hydrating: true }
        }
        if (!cell) {
          checkKey(rect, rects)
          const el = root.ownerDocument.createElement('div')
          el.style.cssText = 'position:absolute;inset-inline-start:0;top:0;contain:strict'
          el.setAttribute('role', 'article')
          el.setAttribute('aria-posinset', String(rect.slot - rect.cycle * layout.itemCount + 1))
          el.setAttribute('data-laneflow-slot', String(rect.slot))
          el.tabIndex = 0
          slotOf.set(el, rect.slot)
          cell = { el, item, rect: { ...rect, width: -1 } }
        }
        place(cell, rect, item)
        next.set(rect.slot, cell)
      }
      // Cells that left the view, except one that holds keyboard focus.
      for (const [slot, cell] of cells) {
        const rect = cell.el.contains(focusedElement()) && layout.getRect(slot)
        if (rect && o.items[rect.index] !== undefined) {
          place(cell, rect, o.items[rect.index] as T)
          next.set(slot, cell)
        } else drop(cell)
      }
      spare = cells
      spare.clear()
      cells = next
    } finally {
      rendering = false
    }
    for (const el of server.values()) el.remove()
    server.clear()
    animateCells(pos + shift - startShift, view)
    order()
    resize()
    let furthest = end
    for (let lane = 0; lane < layout.laneCount; lane++) {
      furthest = Math.max(furthest, end - drift.offset(lane))
    }
    loadMore(furthest, view)
    if (o.onImpression) {
      // A shift change in `resize` moved the scroll position by the same amount.
      const viewPos = pos + shift - startShift
      sightings = []
      for (const { rect, item } of cells.values()) {
        const start = domStart(rect)
        const size = mainSize(rect)
        const visible = Math.min(start + size, viewPos + view) - Math.max(start, viewPos)
        if (visible > 0) {
          const { key, index, slot, cycle } = rect
          sightings.push({ item, key, index, slot, cycle, share: size > 0 ? visible / size : 0 })
        }
      }
      track()
    }
  }

  /** Feeds the impression tracker and wakes up when the next impression is due. */
  function track(): void {
    clearTimeout(impressionTimer)
    const due = tracker.update(now(), sightings, unseen())
    if (due < Number.POSITIVE_INFINITY)
      impressionTimer = setTimeout(track, Math.max(due - now(), 0) + 1)
  }

  function scrollToItem(
    target: { key: Key } | { index: number },
    options: ScrollToItemOptions = {},
  ): boolean {
    const n = layout.itemCount
    let index = slotOfIndex(
      'index' in target
        ? target.index
        : o.items.findIndex((_, i) => keyAt(o.items, i) === target.key),
    )
    if (index < 0) return false
    // While looping, use the repetition closest to the current view.
    if (layout.looping) {
      let near = index
      for (const slot of cells.keys()) {
        near = slot
        break
      }
      index += n * Math.round((near - index) / n)
    }
    const rect = layout.getRect(index)
    if (!rect) return false
    interact()
    const start = domStart(rect)
    const size = mainSize(rect)
    const view = viewSize()
    const pos = getPos()
    const align = options.align ?? 'start'
    let next = start
    if (align === 'center') next = start - (view - size) / 2
    else if (align === 'end') next = start + size - view
    else if (align === 'nearest')
      next = start < pos ? start : start + size > pos + view ? start + size - view : pos
    const smooth = options.behavior === 'smooth' && !motion.matches
    if (smooth) {
      expected = Number.NaN
      const delta = next - pos
      ;(win ? window : root).scrollBy(
        vertical()
          ? { top: delta, behavior: 'smooth' }
          : { left: delta * flip, behavior: 'smooth' },
      )
    } else {
      setPos(next)
      render()
    }
    animate()
    return true
  }

  function inspect(): FlowSnapshot {
    catchUp()
    return {
      root,
      direction: layout.direction,
      laneCount: layout.laneCount,
      laneSize: layout.laneSize,
      gap: o.gap ?? 16,
      padding: o.padding ?? 0,
      viewStart: getPos(),
      viewSize: viewSize(),
      overscan: o.overscan ?? 400,
      cells: [...cells.values()].map(({ el, rect }) => ({
        el,
        rect,
        offset: drift.offset(rect.lane),
        start: domStart(rect),
      })),
    }
  }

  /** Rounds to the device pixel grid, as CSS layout does for boxes. */
  const snap = (value: number): number => {
    const ratio = devicePixelRatio || 1
    return Math.round(value * ratio) / ratio
  }
  /** Main-axis edges are snapped unless drift moves them, where fractions keep motion smooth. */
  const still = (): boolean => !drift.enabled || drift.paused

  /**
   * A cell's box with its edges on device pixels: the start and the end are
   * snapped, the size is what lies between, so borders and images stay sharp.
   */
  function box(rect: ItemRect): { x: number; y: number; width: number; height: number } {
    const v = vertical()
    const crossStart = v ? rect.x : rect.y
    const c0 = snap(crossStart)
    const c1 = snap(crossStart + (v ? rect.width : rect.height))
    const main = domStart(rect)
    const m0 = still() ? snap(main) : main
    const m1 = still() ? snap(main + mainSize(rect)) : main + mainSize(rect)
    return v
      ? { x: c0, y: m0, width: c1 - c0, height: m1 - m0 }
      : { x: m0, y: c0, width: m1 - m0, height: c1 - c0 }
  }

  /** Writes a cell's position and size, unless unchanged: every write invalidates style. */
  function position(cell: Cell<T>, rect: ItemRect, move = true): void {
    const b = box(rect)
    const transform = `translate(${b.x * flip}px,${b.y}px)`
    if (move && cell.transform !== transform) {
      cell.transform = transform
      cell.el.style.transform = transform
    }
    const size = `${b.width},${b.height}`
    if (cell.box !== size) {
      cell.box = size
      cell.el.style.width = `${b.width}px`
      cell.el.style.height = `${b.height}px`
    }
  }

  /** Names a cell's article from `getLabel`. */
  function nameCell({ el, item, rect }: Cell<T>): void {
    const name = o.getLabel?.(item, rect.index)
    if (name) el.setAttribute('aria-label', name)
    else el.removeAttribute('aria-label')
  }

  function place(cell: Cell<T>, rect: ItemRect, item: T): void {
    const prev = cell.rect
    // A running drift animation overrides the position; it is written when the animation stops.
    position(cell, rect, !cell.motion)
    const sized = prev.width !== rect.width || prev.height !== rect.height
    cell.rect = rect
    if (sized || cell.item !== item) {
      cell.item = item
      const { key, index, slot, cycle, lane, width, height } = rect
      const hydrating = cell.hydrating === true
      cell.hydrating = false
      if (o.getLabel) nameCell(cell)
      o.render(cell.el, item, { key, index, slot, cycle, lane, width, height, hydrating })
      // Rendering may have added focusable elements to a hidden repetition.
      if (cell.hidden) conceal(cell.el, true)
    }
  }

  /**
   * Hides a loop repetition from assistive technology and the tab order, or
   * exposes it again. Unlike `inert`, a hidden repetition still takes clicks.
   */
  function conceal(el: HTMLElement, hidden: boolean): void {
    if (hidden) {
      el.setAttribute('aria-hidden', 'true')
      el.tabIndex = -1
      for (const target of el.querySelectorAll<HTMLElement>(TABBABLE)) {
        if (target.dataset.laneflowTabindex === undefined)
          target.dataset.laneflowTabindex = target.getAttribute('tabindex') ?? ''
        target.tabIndex = -1
      }
    } else {
      el.removeAttribute('aria-hidden')
      el.tabIndex = 0
      for (const target of el.querySelectorAll<HTMLElement>('[data-laneflow-tabindex]')) {
        const value = target.dataset.laneflowTabindex
        if (value) target.setAttribute('tabindex', value)
        else target.removeAttribute('tabindex')
        delete target.dataset.laneflowTabindex
      }
    }
  }

  function drop(cell: Cell<T>): void {
    stopMotion(cell)
    o.release?.(cell.el, cell.item)
    cell.el.remove()
  }

  /**
   * Keeps document order equal to item order, and exposes each item to
   * assistive technology only once: loop repetitions are hidden, but clickable.
   * Mounted cells are always in slot order, so only new cells are inserted,
   * and a focused cell is never moved.
   */
  function order(): void {
    const slots = slotBuffer
    slots.length = 0
    for (const slot of cells.keys()) slots.push(slot)
    slots.sort((a, b) => a - b)
    exposed.clear()
    const active = focusedElement()
    const preferred = (slot: number): boolean =>
      slot === focusing || (cells.get(slot) as Cell<T>).el.contains(active)
    for (const slot of slots)
      if (preferred(slot)) exposed.add((cells.get(slot) as Cell<T>).rect.index)
    const size = o.exhausted ? String(layout.itemCount) : '-1'
    let prev: Element | null = null
    for (const slot of slots) {
      const cell = cells.get(slot) as Cell<T>
      const { el, rect } = cell
      if (!el.parentNode) content.insertBefore(el, prev ? prev.nextSibling : content.firstChild)
      prev = el
      const repeat = !preferred(slot) && exposed.has(rect.index)
      exposed.add(rect.index)
      if ((cell.hidden === true) !== repeat) {
        cell.hidden = repeat
        conceal(el, repeat)
      }
      if (el.getAttribute('aria-setsize') !== size) el.setAttribute('aria-setsize', size)
    }
    setBusy(busy())
  }

  function setBusy(value: boolean): void {
    const text = String(value)
    if (content.getAttribute('aria-busy') !== text) content.setAttribute('aria-busy', text)
  }

  /**
   * A feed is busy while more items load, and also while it is still empty but
   * may receive items: an empty feed that is not busy has no required articles.
   */
  function busy(): boolean {
    return pending || (layout.itemCount === 0 && !o.exhausted && o.onEndReached !== undefined)
  }

  /** Scrolls a slot into view and renders, so it and its neighbors are mounted. */
  function reveal(slot: number): void {
    const rect = layout.getRect(slot)
    if (!rect) return
    const start = domStart(rect)
    const end = start + mainSize(rect)
    const pos = getPos()
    const view = viewSize()
    // Sticky headers and footers declare themselves with scroll-padding.
    const padding = getComputedStyle(win ? root.ownerDocument.documentElement : root)
    const px = (value: string): number => parseFloat(value) || 0
    const before = px(vertical() ? padding.scrollPaddingTop : padding.scrollPaddingInlineStart)
    const after = px(vertical() ? padding.scrollPaddingBottom : padding.scrollPaddingInlineEnd)
    if (start < pos + before) setPos(start - before)
    else if (end > pos + view - after) setPos(Math.min(start - before, end - view + after))
    render()
  }

  function focusSlot(slot: number): boolean {
    focusing = slot
    reveal(slot)
    const cell = cells.get(slot)
    focusing = undefined
    cell?.el.focus({ preventScroll: true })
    return !!cell
  }

  const TABBABLE =
    'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

  function cellOf(node: EventTarget | null): HTMLElement | undefined {
    for (let el = node as Element | null; el && el !== content; el = el.parentElement) {
      if (slotOf.has(el)) return el as HTMLElement
    }
    return undefined
  }

  // Where keyboard focus entered the feed, for one pass through a loop.
  let entry: { slot: number; back: boolean } | undefined

  function onFocus(event: Event): void {
    const el = cellOf(event.target)
    if (!el) return
    const slot = slotOf.get(el) as number
    const from = (event as FocusEvent).relatedTarget as Node | null
    if (!from || !root.contains(from)) {
      entry = { slot, back: !!from && follows(from) }
    }
    reveal(slot)
  }

  const editable = (node: EventTarget | null): boolean => {
    const el = node as HTMLElement | null
    return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
  }

  /** Moves focus to the first tab stop after the feed, or the last one before it. */
  function leave(dir: 1 | -1): boolean {
    // From inside a shadow tree, go on around its host.
    for (let from: Element | undefined = root; from; from = hostOf(from)) {
      const at = from
      const side = dir > 0 ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING
      const stops = [
        ...(at.getRootNode() as ParentNode & Node).querySelectorAll<HTMLElement>(TABBABLE),
      ].filter(
        (el) =>
          el.tabIndex >= 0 &&
          !at.contains(el) &&
          el.getClientRects().length > 0 &&
          at.compareDocumentPosition(el) & side,
      )
      const target = stops.at(dir > 0 ? 0 : -1)
      target?.focus()
      if (target) return true
    }
    return false
  }

  /** Moves focus between items in item order, also to items that are not mounted yet. */
  function onKey(event: KeyboardEvent): void {
    const el = cellOf(event.target)
    if (!el) return
    if (
      event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      (event.key === 'End' || event.key === 'Home')
    ) {
      if (leave(event.key === 'End' ? 1 : -1)) event.preventDefault()
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const slot = slotOf.get(el) as number
    let dir = 0
    const paging = !editable(event.target)
    if (event.key === 'PageDown' && paging) dir = 1
    else if (event.key === 'PageUp' && paging) dir = -1
    else if (event.key === 'Tab') {
      const stops = [el, ...el.querySelectorAll(TABBABLE)]
      const at = stops.indexOf(event.target as Element)
      if (event.shiftKey && at === 0) dir = -1
      else if (!event.shiftKey && at === stops.length - 1) dir = 1
    }
    if (!dir) return
    const target = slot + dir
    const n = layout.itemCount
    // One pass through the items from where focus entered; then focus leaves the flow.
    const pass = entry ?? { slot, back: false }
    const inCycle = layout.looping
      ? pass.back
        ? target <= pass.slot && target > pass.slot - n
        : target >= pass.slot && target < pass.slot + n
      : target >= 0 && target < n
    if (inCycle) {
      if (focusSlot(target)) event.preventDefault()
    } else if (event.key === 'Tab' && leave(dir > 0 ? 1 : -1)) event.preventDefault()
  }

  function loadMore(end: number, view: number): void {
    if (!o.onEndReached || o.exhausted || layout.looping) return
    let count = o.items.length
    while (count > 0 && o.items[count - 1] == null) count--
    const last = count ? keyAt(o.items, count - 1) : null
    if (last === requestedFor) return
    const reach = end + view * (o.endThreshold ?? 1)
    if (!layout.complete) layout.query(end, reach)
    if (!layout.complete || layout.contentSize > reach) return
    requestedFor = last
    pending = true
    setBusy(true)
    say(message('loading'))
    const controller = new AbortController()
    request = controller
    const result = o.onEndReached({ signal: controller.signal }) as Promise<unknown> | undefined
    // A cancelled request no longer speaks for the flow's loading state.
    const settle = (): void => {
      if (request !== controller) return
      request = undefined
      pending = false
      setBusy(busy())
    }
    // A failed request allows the next one, on the next scroll or resize.
    result?.then?.(settle, () => {
      if (request !== controller) return
      if (requestedFor === last) requestedFor = undefined
      say(message('failed'))
      settle()
    })
  }

  /** Moves the coordinate origin near the view while looping, so positions stay small. */
  function rebase(): void {
    // Moving the position under a dragged scrollbar thumb fights the drag;
    // releasing the pointer calls this again.
    if (!layout.looping || pressed) return
    const pos = getPos() - shift
    if (win ? pos < SPAN / 2 : Math.abs(pos) < loopSpan() * (0.5 - EDGE)) return
    const offset = layout.placement === 'balanced' ? drift.offset(0) : 0
    const delta = moveOrigin((win ? pos - SPAN / 8 : pos) - offset)
    setPos(getPos() - delta)
    render()
  }

  /** Aborts the pending request for more items, if any. */
  function cancel(): void {
    request?.abort()
    request = undefined
  }

  /** True if `next` keeps the first and last of the current items and does not shrink. */
  function appends(prev: readonly T[], next: readonly T[]): boolean {
    if (next.length < prev.length) return false
    if (prev.length === 0) return true
    const same = (i: number): boolean =>
      next[i] === prev[i] || (prev[i] != null && keyAt(next, i) === keyAt(prev, i))
    return same(0) && same(prev.length - 1)
  }

  /** Slot to look near after the items changed: the anchor if still placed, else the placed range. */
  function nearSlot(slot: number): number {
    const placed = layout.placedSlots
    if (!placed) return 0
    return slot >= placed.first && slot <= placed.last ? slot : placed.first
  }

  /** Slot and item index of the cell that has keyboard focus, if any. */
  function focused(): { slot: number; index: number } | undefined {
    const active = focusedElement()
    const el = active && active !== content && content.contains(active) ? cellOf(active) : undefined
    const slot = el && slotOf.get(el)
    const index = slot === undefined ? undefined : layout.getRect(slot)?.index
    return slot === undefined || index === undefined ? undefined : { slot, index }
  }

  /** Focus fell to the page because its item was removed: move it to the item now there. */
  function recoverFocus(index: number, slot: number): void {
    const n = layout.itemCount
    if (n === 0) {
      content.tabIndex = -1
      content.focus({ preventScroll: true })
      return
    }
    // The item now at that index, or the closest present one before it.
    let at = Math.min(index, o.items.length - 1)
    while (at > 0 && o.items[at] == null) at--
    const target = Math.max(0, slotOfIndex(at))
    for (const cell of cells.values()) {
      if (cell.rect.slot - cell.rect.cycle * n === target && !cell.hidden) {
        cell.el.focus({ preventScroll: true })
        return
      }
    }
    focusSlot(layout.looping ? Math.floor(slot / n) * n + target : target)
  }

  // Polite live region for `announce`.
  let status: HTMLElement | undefined
  function setupAnnounce(): void {
    if (o.announce && !status) {
      status = root.ownerDocument.createElement('div')
      status.setAttribute('role', 'status')
      status.setAttribute('data-laneflow-status', '')
      status.style.cssText =
        'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap'
      content.after(status)
    } else if (!o.announce && status) {
      status.remove()
      status = undefined
    }
  }
  /** The announcement text for an event, from `announce` or the English default. */
  function message(kind: keyof Announcements, count = 0): string {
    const texts = typeof o.announce === 'object' ? o.announce : {}
    if (kind === 'loaded') return (texts.loaded ?? ((c: number) => `${c} items loaded`))(count)
    const defaults = {
      loading: 'Loading more items',
      end: 'End of list',
      failed: 'Could not load more items',
    }
    return texts[kind] ?? defaults[kind]
  }
  function say(text: string): void {
    if (!status) return
    // A repeated message must still change the region to be announced again.
    status.textContent = status.textContent === text ? `${text}\u00a0` : text
  }

  function update(partial: Partial<LaneFlowOptions<T>>): void {
    const prev = o
    const focus = 'items' in partial ? focused() : undefined
    o = { ...o, ...partial }
    if ('announce' in partial) setupAnnounce()
    const added =
      'items' in partial && prev.items !== o.items && appends(prev.items, o.items)
        ? o.items.length - prev.items.length
        : 0
    if ('items' in partial || 'exhausted' in partial) pending = false
    if ('exhausted' in partial && o.exhausted) cancel()
    if ('items' in partial && prev.items !== o.items) {
      const { anchor, offset } = firstVisible()
      if (!appends(prev.items, o.items)) {
        cancel()
        requestedFor = undefined
      }
      layout.setItems(o.items)
      layout.setExhausted(o.exhausted === true)
      // Keep the first visible item where it was, or start over if it is gone.
      if (anchor) {
        const near = nearSlot(anchor.rect.slot)
        const first = o.items.findIndex((item) => item != null)
        const firstKey = first < 0 ? undefined : keyAt(o.items, first)
        if (
          !restore(anchor.rect.key, offset, anchor.rect.index, near) &&
          !(firstKey !== undefined && restore(firstKey, 0, first, nearSlot(0)))
        ) {
          resize()
          setPos(0)
        }
      }
    }
    if ('exhausted' in partial) layout.setExhausted(o.exhausted === true)
    if (placement() !== layout.placement) {
      relayout(() => {
        layout = createLayout<T>(layoutOptions())
        layout.setItems(o.items)
        layout.setExhausted(o.exhausted === true)
        layout.setCrossSize(crossSize)
      })
    } else if (
      LAYOUT_KEYS.some(
        (key) =>
          key in partial && prev[key as keyof typeof prev] !== partial[key as keyof typeof partial],
      )
    ) {
      relayout(() => layout.setOptions(layoutOptions()))
    }
    if ('drift' in partial) configureDrift()
    if ('label' in partial) label()
    if (prev.getLabel !== o.getLabel) for (const cell of cells.values()) nameCell(cell)
    if (prev.scroller !== o.scroller || prev.wheel !== o.wheel || prev.direction !== o.direction) {
      unbind()
      bind()
      crossSize = -1
    }
    render()
    checkLoop()
    if (focus && !content.contains(focusedElement())) recoverFocus(focus.index, focus.slot)
    // One message per update, so a second one does not cut off the first.
    const ended = o.exhausted === true && !prev.exhausted
    const texts = [added > 0 && message('loaded', added), ended && message('end')]
    const text = texts.filter(Boolean).join('. ')
    if (text) say(text)
  }

  layout.setItems(o.items)
  layout.setExhausted(o.exhausted === true)
  content.setAttribute('role', 'feed')
  content.setAttribute('data-laneflow-content', '')
  content.setAttribute('aria-busy', String(busy()))
  const label = (): void => {
    if (o.label) content.setAttribute('aria-label', o.label)
    else content.removeAttribute('aria-label')
  }
  label()
  if (content.parentNode !== root) root.append(content)
  setupAnnounce()
  // A 1rem probe: text-only zoom and user styles change the root font size.
  const probe = root.ownerDocument.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText =
    'position:absolute;top:0;left:0;width:1rem;height:0;visibility:hidden;pointer-events:none'
  root.append(probe)
  const remObserver = new ResizeObserver(() => {
    const next = parseFloat(getComputedStyle(probe).width)
    if (next > 0 && next !== rem) {
      rem = next
      if (o.rem === undefined && o.getExtra) relayout(() => layout.setOptions(layoutOptions()))
    }
  })
  remObserver.observe(probe)
  bind()
  render()
  if (o.initialAnchor) {
    const { key, offset } = o.initialAnchor
    if (restore(key, offset, 0, nearSlot(0))) render()
  }
  configureDrift()
  checkLoop()

  const api: LaneFlow<T> = {
    update,
    get layout() {
      return layout
    },
    pause() {
      catchUp()
      drift.setPaused(true, now())
      animate()
      // Stopped edges snap to device pixels.
      schedule()
    },
    resume() {
      drift.setPaused(false, now())
      animate()
    },
    get paused() {
      return drift.paused
    },
    scrollTo: scrollToItem,
    getAnchor() {
      const { anchor, offset } = firstVisible()
      return anchor ? { key: anchor.rect.key, offset } : undefined
    },
    inspect,
    destroy() {
      cancel()
      unbind()
      cancelAnimationFrame(animation)
      cancelAnimationFrame(frame)
      clearTimeout(sleep)
      clearTimeout(idleTimer)
      clearTimeout(impressionTimer)
      for (const cell of cells.values()) drop(cell)
      cells.clear()
      content.remove()
      status?.remove()
      remObserver.disconnect()
      probe.remove()
      root.style.cssText = rootStyle
    },
  }
  return api
}
