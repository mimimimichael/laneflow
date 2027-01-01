import { describe, expect, it } from 'vitest'
import { bpmToSpeed, createDrift, isUniform, offsetAt } from './drift.ts'

/** A drift that also measures a lane's speed, over the millisecond after the last `advance`. */
function timedDrift() {
  const drift = createDrift()
  const { advance } = drift
  let time = 0
  return Object.assign(drift, {
    advance(now: number): boolean {
      time = now
      return advance(now)
    },
    velocity(lane: number): number {
      const before = drift.offset(lane)
      advance(time + 1)
      return (before - drift.offset(lane)) * 1000
    },
  })
}

/** Runs a drift at 60 fps from `from` to `to` ms. */
function run(drift: ReturnType<typeof timedDrift>, from: number, to: number): void {
  for (let t = from; t <= to; t += 1000 / 60) drift.advance(t)
  drift.advance(to)
}

describe('drift', () => {
  it('moves opposite lanes by their own speeds', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, lanes: [1, -1, 1], easing: 1 }, 3, false)
    drift.advance(0)
    drift.advance(1) // past the 1 ms ease-in
    const start = [0, 1, 2].map((lane) => drift.offset(lane))
    run(drift, 1, 1001)
    const moved = [0, 1, 2].map((lane) => drift.offset(lane) - (start[lane] as number))
    expect(moved[0]).toBeCloseTo(-30, 6)
    expect(moved[1]).toBeCloseTo(30, 6)
    expect(moved[2]).toBeCloseTo(-30, 6)
  })

  it('eases in from rest instead of jumping to full speed', () => {
    const drift = timedDrift()
    drift.configure({ speed: 60, easing: 1000 }, 1, false)
    drift.advance(0)
    drift.advance(16)
    expect(Math.abs(drift.velocity(0))).toBeLessThan(1)
    run(drift, 16, 500)
    expect(drift.velocity(0)).toBeGreaterThan(20)
    expect(drift.velocity(0)).toBeLessThan(60)
    run(drift, 500, 1500)
    expect(drift.velocity(0)).toBeCloseTo(60, 6)
  })

  it('stops within one frame on interaction and keeps the content where it was', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, easing: 1 }, 2, false)
    run(drift, 0, 2000)
    drift.interact(2000)
    const at = drift.offset(0)
    drift.advance(2016)
    expect(drift.velocity(0)).toBe(0)
    expect(drift.offset(0)).toBe(at)
  })

  it('resumes after the idle delay, smoothly', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 5000, easing: 1000 }, 1, false)
    run(drift, 0, 2000)
    drift.interact(2000)
    run(drift, 2000, 6990)
    expect(drift.velocity(0)).toBe(0)
    run(drift, 6990, 7100)
    expect(drift.velocity(0)).toBeGreaterThan(0)
    expect(drift.velocity(0)).toBeLessThan(5)
    run(drift, 7100, 8100)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('holds while hovering or focused, then waits the idle delay', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 1000, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    drift.hold('hover', true, 1000)
    run(drift, 1000, 20_000)
    expect(drift.velocity(0)).toBe(0)
    drift.hold('hover', false, 20_000)
    run(drift, 20_000, 20_900)
    expect(drift.velocity(0)).toBe(0)
    run(drift, 20_900, 21_100)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('ignores the end of a hold that was never active', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 5000, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    const at = drift.offset(0)
    drift.hold('pointer', false, 1000)
    drift.hold('hover', false, 1000)
    run(drift, 1000, 2000)
    expect(drift.offset(0)).toBeCloseTo(at - 30, 6)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('resumes at once when ignoreInput is turned on during a hold', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 5000, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    drift.hold('hover', true, 1000)
    run(drift, 1000, 2000)
    const at = drift.offset(0)
    expect(drift.velocity(0)).toBe(0)
    drift.configure({ speed: 30, idle: 5000, easing: 1, ignoreInput: true }, 1, false)
    run(drift, 2000, 3000)
    expect(drift.offset(0)).toBeCloseTo(at - 30, 6)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('ends a hold without activity after maxHold, then waits the idle delay', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 5000, maxHold: 30_000, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    drift.hold('hover', true, 1000)
    run(drift, 1000, 35_900)
    expect(drift.velocity(0)).toBe(0)
    run(drift, 35_900, 36_100)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('keeps holds while there is activity', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 1000, maxHold: 2000, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    drift.hold('hover', true, 1000)
    drift.hold('focus', true, 1000)
    for (let t = 1000; t < 10_000; t += 1000) {
      run(drift, t, t + 1000)
      // Key presses refresh every hold.
      drift.interact(t + 1000)
    }
    expect(drift.velocity(0)).toBe(0)
    drift.hold('hover', false, 10_000)
    // Focus was refreshed at 10 s and lasts until 12 s, then 1 s idle.
    run(drift, 10_000, 12_900)
    expect(drift.velocity(0)).toBe(0)
    run(drift, 12_900, 13_100)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('ignores holds with maxHold 0 and keeps them forever with Infinity', () => {
    const off = timedDrift()
    off.configure({ speed: 30, idle: 1000, maxHold: 0, easing: 1 }, 1, false)
    run(off, 0, 1000)
    off.hold('focus', true, 1000)
    run(off, 1000, 2100)
    expect(off.velocity(0)).toBeCloseTo(30, 6)
    const forever = timedDrift()
    forever.configure(
      { speed: 30, idle: 1000, maxHold: Number.POSITIVE_INFINITY, easing: 1 },
      1,
      false,
    )
    run(forever, 0, 1000)
    forever.hold('focus', true, 1000)
    run(forever, 1000, 200_000)
    expect(forever.velocity(0)).toBe(0)
  })

  it('tells when it can move again, so callers can sleep instead of rendering', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 1000, maxHold: 5000, easing: 1 }, 1, false)
    run(drift, 0, 500)
    expect(drift.restingUntil(500)).toBe(500)
    drift.interact(500)
    drift.advance(516)
    expect(drift.restingUntil(516)).toBe(1500)
    drift.hold('hover', true, 600)
    drift.advance(616)
    expect(drift.restingUntil(616)).toBe(5600)
    // Sleeping until the hold expires: the idle delay counts from the expiry.
    drift.advance(5600)
    expect(drift.restingUntil(5600)).toBe(6600)
    drift.setPaused(true, 6600)
    expect(drift.restingUntil(6600)).toBe(Number.POSITIVE_INFINITY)
  })

  it('stays paused by the host past the idle delay until resumed', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, idle: 1000, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    drift.setPaused(true, 1000)
    const at = drift.offset(0)
    run(drift, 1000, 60_000)
    expect(drift.offset(0)).toBe(at)
    expect(drift.advance(60_001)).toBe(false)
    drift.setPaused(false, 60_000)
    run(drift, 60_000, 61_000)
    expect(drift.velocity(0)).toBeCloseTo(30, 6)
  })

  it('is off under reduced motion unless the app opts in', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30 }, 1, true)
    expect(drift.enabled).toBe(false)
    run(drift, 0, 3000)
    expect(drift.offset(0)).toBe(0)
    drift.configure({ speed: 30, reducedMotion: 'ignore' }, 1, true)
    expect(drift.enabled).toBe(true)
  })

  it('does not jump after a long pause between frames', () => {
    const drift = timedDrift()
    drift.configure({ speed: 30, easing: 1 }, 1, false)
    run(drift, 0, 1000)
    const at = drift.offset(0)
    drift.advance(3_600_000)
    expect(at - drift.offset(0)).toBeLessThanOrEqual(3 + 1e-9)
  })

  it('shifts and clamps offsets', () => {
    const drift = timedDrift()
    drift.configure({ speed: 10 }, 2, false)
    drift.shift(100)
    expect(drift.offset(1)).toBe(100)
    drift.clamp(1, 0, 50)
    expect(drift.offset(1)).toBe(50)
  })

  it('knows when lanes move as one', () => {
    expect(isUniform(undefined)).toBe(true)
    expect(isUniform({ lanes: [2, 2] })).toBe(true)
    expect(isUniform({ lanes: [1, -1] })).toBe(false)
  })

  describe('speed changes while drifting', () => {
    it('continue from where the lanes are, at the new speed', () => {
      const drift = timedDrift()
      drift.configure({ speed: 100, lanes: [1, -1], easing: 1 }, 2, false)
      drift.restart(0)
      drift.sync(10_000)
      const before = [drift.offset(0), drift.offset(1)]
      drift.configure({ speed: 200, lanes: [1, -1], easing: 1 }, 2, false)
      const m = drift.motion()
      if (!m) throw new Error('no motion')
      // At the moment of the change, nothing jumps.
      expect(offsetAt(m, 0, 10_000)).toBeCloseTo(before[0] as number, 6)
      expect(offsetAt(m, 1, 10_000)).toBeCloseTo(before[1] as number, 6)
      // One second later, each lane moved 200 px in its direction.
      expect(offsetAt(m, 0, 11_000) - (before[0] as number)).toBeCloseTo(-200, 6)
      expect(offsetAt(m, 1, 11_000) - (before[1] as number)).toBeCloseTo(200, 6)
    })

    it('keep the ease-in phase when the change comes while easing in', () => {
      const drift = timedDrift()
      drift.configure({ speed: 100, easing: 1000 }, 1, false)
      drift.restart(0)
      drift.sync(400)
      const before = drift.offset(0)
      drift.configure({ speed: 200, easing: 1000 }, 1, false)
      const m = drift.motion()
      if (!m) throw new Error('no motion')
      expect(offsetAt(m, 0, 400)).toBeCloseTo(before, 6)
      // Still easing: slower than full speed right after the change, full speed later.
      const step = (t: number): number => offsetAt(m, 0, t) - offsetAt(m, 0, t + 10)
      expect(step(400) / 0.01).toBeLessThan(200)
      expect(step(2000) / 0.01).toBeCloseTo(200, 6)
    })

    it('apply the same way in the frame engine', () => {
      const drift = timedDrift()
      drift.configure({ speed: 100, easing: 1 }, 1, false)
      run(drift, 0, 2000)
      const before = drift.offset(0)
      drift.configure({ speed: 300, easing: 1 }, 1, false)
      run(drift, 2000, 3000)
      expect(drift.offset(0) - before).toBeCloseTo(-300, 3)
    })
  })

  it('converts a tempo to a speed', () => {
    expect(bpmToSpeed(120, 300)).toBe(600)
    expect(bpmToSpeed(60, 250)).toBe(250)
    expect(bpmToSpeed(0, 300)).toBe(0)
    for (const [bpm, distance] of [
      [-120, 300],
      [120, -1],
      [Number.NaN, 300],
      [120, Number.POSITIVE_INFINITY],
    ] as const) {
      expect(bpmToSpeed(bpm, distance)).toBe(0)
    }
  })
})
