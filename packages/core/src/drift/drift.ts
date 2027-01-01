/** Autonomous lane motion. */
export interface DriftOptions {
  /** Base speed in pixels per second. Positive moves content toward the start, like scrolling forward. Default 30. */
  speed?: number | undefined
  /**
   * Speed factor per lane, repeated across lanes. `[1, -1]` makes every
   * second lane run backward; `[1, 0.5]` gives a parallax look. Default `[1]`.
   */
  lanes?: readonly number[] | undefined
  /** Milliseconds without user input before drift resumes. Default 5000. */
  idle?: number | undefined
  /**
   * Milliseconds a hover, focus or pressed pointer keeps drift at rest
   * without activity (pointer movement, key presses). After that the hold
   * ends and the idle delay applies. Default 30000; `0` turns holds off.
   */
  maxHold?: number | undefined
  /**
   * Whether user input pauses and holds drift. `false` (default): pointer,
   * touch, wheel, keyboard, hover, focus and scrolling pause drift. `true`:
   * user input neither pauses nor holds drift; items stay clickable,
   * scrolling works and `pause()` / `resume()` still apply.
   */
  ignoreInput?: boolean | undefined
  /** Milliseconds drift takes to ease from rest to full speed. Default 1200. */
  easing?: number | undefined
  /**
   * Who lets users pause drift (WCAG 2.2.2). `'auto'` (default) expects
   * `createPauseButton` and warns in development when drift moves for five
   * seconds without one. `'custom'`: the app has its own control. `'none'`:
   * nobody interacts with the screen, such as unattended signage.
   */
  pauseControl?: 'auto' | 'custom' | 'none' | undefined
  /**
   * How drift moves. `'compositor'` (default) hands the motion to the
   * browser's compositor with Web Animations, so the main thread only works
   * when cells mount or leave. `'frame'` moves cells from a frame loop on the
   * main thread; it is also the fallback where Web Animations are missing.
   */
  engine?: 'compositor' | 'frame' | undefined
  /** `'respect'` (default) keeps drift off when the system asks for reduced motion. */
  reducedMotion?: 'respect' | 'ignore' | undefined
}

/** Reasons that hold drift at rest for as long as they last. */
export type DriftHold = 'hover' | 'focus' | 'pointer'

export interface Drift {
  /**
   * Applies options; `reduced` is the system's reduced-motion preference.
   * A running motion continues from the current offsets at the new speeds,
   * instead of applying them since the last rest.
   */
  configure(options: DriftOptions | undefined, laneCount: number, reduced: boolean): void
  /** A user interaction: stops drift at once, restarts the idle delay and refreshes holds. */
  interact(now: number): void
  /** Starts, refreshes or ends a lasting interaction such as hovering. */
  hold(reason: DriftHold, active: boolean, now: number): void
  /** Programmatic pause, independent of user input. */
  setPaused(paused: boolean, now: number): void
  readonly paused: boolean
  /** True if drift is configured and allowed to run, ignoring pauses. */
  readonly enabled: boolean
  /** Advances to `now` (ms). Returns true while further frames can change offsets. */
  advance(now: number): boolean
  /**
   * Earliest time (ms) at which drift can move again: `now` or earlier while
   * it moves, a later time while it rests (idle delay, holds), `Infinity`
   * while paused, disabled or held without a time limit. Lets the caller
   * sleep instead of rendering identical frames.
   */
  restingUntil(now: number): number
  /** Offset of a lane along the main axis, in pixels. */
  offset(lane: number): number
  /** Adds `delta` to every lane offset. */
  shift(delta: number): void
  /** Keeps a lane offset within `[min, max]`. */
  clamp(lane: number, min: number, max: number): void
  /**
   * The motion from the last rest on, for an engine that animates it ahead
   * of time: offsets at rest, when easing starts, how long it takes, and the
   * full speed per lane. `undefined` while paused, disabled or held.
   */
  motion(): Motion | undefined
  /** Sets the offsets to where the motion has them at `now`, without frames in between. */
  sync(now: number): void
  /** Starts a new motion from the current offsets, easing in from `now`. */
  restart(now: number): void
}

export interface Motion {
  anchor: readonly number[]
  restUntil: number
  easing: number
  speeds: readonly number[]
}

/**
 * Drift speed in pixels per second that covers `distancePerBeat` pixels per
 * beat at `bpm` beats per minute, for drift that follows music. Invalid input
 * gives `0`; the direction comes from `drift.lanes`.
 */
export function bpmToSpeed(bpm: number, distancePerBeat: number): number {
  const valid = (value: number): boolean => Number.isFinite(value) && value >= 0
  return valid(bpm) && valid(distancePerBeat) ? (bpm / 60) * distancePerBeat : 0
}

/** Offset of a lane at time `t` along a motion: rest, smoothstep ease-in, then full speed. */
export function offsetAt(m: Motion, lane: number, t: number): number {
  const a = m.anchor[lane] ?? 0
  const v = m.speeds[lane] ?? 0
  if (t <= m.restUntil) return a
  const x = (t - m.restUntil) / m.easing
  // The integral of smoothstep: x^3 - x^4 / 2, reaching 1/2 at x = 1.
  if (x < 1) return a - (v / 1000) * m.easing * (x * x * x - (x * x * x * x) / 2)
  return a - (v / 1000) * (m.easing / 2 + (t - m.restUntil - m.easing))
}

/** True if all factors are equal, so the lanes move as one. */
export const isUniform = (options: DriftOptions | undefined): boolean =>
  !options?.lanes || options.lanes.every((factor) => factor === options.lanes?.[0])

/** Longest time step in ms; a hidden tab resumes where it stopped instead of jumping. */
const MAX_STEP = 100

const smoothstep = (t: number): number => (t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t))

export function createDrift(): Drift {
  let options: DriftOptions | undefined
  let speeds: number[] = []
  let offsets: number[] = []
  let enabled = false
  let paused = false
  // Active holds with the time of their last activity.
  const holds = new Map<DriftHold, number>()
  // Drift eases in from rest starting at `restUntil`; NaN until the first frame.
  let restUntil = Number.NaN
  let last = Number.NaN
  let anchor: number[] = []

  const finite = (value: number | undefined, fallback: number): number =>
    value !== undefined && Number.isFinite(value) ? value : fallback

  const idleTime = (): number => finite(options?.idle, 5000)
  const easeTime = (): number => Math.max(finite(options?.easing, 1200), 1)

  /** `maxHold` in ms; `Infinity` keeps holds forever, invalid values use the default. */
  const maxHold = (): number => {
    const value = options?.maxHold
    return value === undefined || Number.isNaN(value) ? 30_000 : Math.max(value, 0)
  }

  function settle(now: number, delay = idleTime()): void {
    restUntil = now + delay
    anchor = offsets.slice()
  }

  const drift: Drift = {
    configure(next, laneCount, reduced) {
      options = next
      if (next?.ignoreInput) {
        holds.clear()
        // Ignoring input ends a hold or idle delay at once.
        restUntil = Math.min(restUntil, last)
      }
      const base = finite(next?.speed, 30)
      const factors = next?.lanes?.length ? next.lanes : [1]
      speeds = Array.from(
        { length: laneCount },
        (_, lane) => base * finite(factors[lane % factors.length], 0),
      )
      offsets = Array.from({ length: laneCount }, (_, lane) => offsets[lane] ?? offsets[0] ?? 0)
      enabled =
        next !== undefined &&
        speeds.some((s) => s !== 0) &&
        (!reduced || next.reducedMotion === 'ignore')
      if (!Number.isNaN(restUntil) && !Number.isNaN(last)) {
        // The offsets hold for the time of the last frame or sync. Choose
        // anchors so the motion with the new speeds and easing passes through
        // them then, keeping the ease-in phase.
        const easing = easeTime()
        const covered = -offsetAt({ anchor: [0], restUntil, easing, speeds: [1] }, 0, last)
        anchor = offsets.map((offset, lane) => offset + (speeds[lane] as number) * covered)
      }
    },
    interact(now) {
      for (const reason of holds.keys()) holds.set(reason, now)
      settle(now)
    },
    hold(reason, active, now) {
      const was = holds.has(reason)
      if (active && maxHold() > 0) holds.set(reason, now)
      else holds.delete(reason)
      // Ending a hold that never started is not an interaction with the flow.
      if (active || was) settle(now)
    },
    setPaused(value, now) {
      paused = value
      // Resuming eases in right away.
      settle(now, 0)
    },
    get paused() {
      return paused
    },
    get enabled() {
      return enabled
    },
    advance(now) {
      if (Number.isNaN(last)) last = now
      if (Number.isNaN(restUntil)) restUntil = now
      const dt = Math.min(Math.max(now - last, 0), MAX_STEP) / 1000
      last = now
      if (!enabled || paused) return false
      const limit = maxHold()
      for (const [reason, since] of holds) {
        if (now - since < limit) continue
        holds.delete(reason)
        // The idle delay starts when the hold ended, also if no frame ran then.
        restUntil = Math.max(restUntil, since + limit + idleTime())
      }
      if (holds.size > 0) {
        settle(now)
        return true
      }
      const factor = smoothstep((now - restUntil) / easeTime())
      for (let lane = 0; lane < offsets.length; lane++) {
        offsets[lane] = (offsets[lane] as number) - (speeds[lane] as number) * factor * dt
      }
      return true
    },
    restingUntil(now) {
      if (!enabled || paused) return Number.POSITIVE_INFINITY
      if (holds.size > 0) {
        let until = Number.POSITIVE_INFINITY
        for (const since of holds.values()) until = Math.min(until, since + maxHold())
        return until
      }
      return Number.isNaN(restUntil) ? now : Math.max(now, restUntil)
    },
    offset(lane) {
      return offsets[lane] ?? 0
    },
    shift(delta) {
      for (let lane = 0; lane < offsets.length; lane++)
        offsets[lane] = (offsets[lane] as number) + delta
      for (let lane = 0; lane < anchor.length; lane++)
        anchor[lane] = (anchor[lane] as number) + delta
    },
    motion() {
      if (!enabled || paused || holds.size > 0 || Number.isNaN(restUntil)) return undefined
      if (anchor.length !== offsets.length) anchor = offsets.slice()
      return { anchor, restUntil, easing: easeTime(), speeds }
    },
    restart(now) {
      settle(now, 0)
    },
    sync(now) {
      const m = drift.motion()
      if (!m) return
      for (let lane = 0; lane < offsets.length; lane++) offsets[lane] = offsetAt(m, lane, now)
      last = now
    },
    clamp(lane, min, max) {
      const value = offsets[lane]
      if (value !== undefined && min <= max) offsets[lane] = Math.min(Math.max(value, min), max)
    },
  }
  return drift
}
