import { describe, expect, it } from 'vitest'
import { createImpressionTracker, type Impression, type Sighting } from './impressions.ts'

const sight = (slot: number, share = 1, cycle = 0): Sighting<string> => ({
  item: `item-${slot % 10}`,
  key: slot % 10,
  index: slot % 10,
  slot,
  cycle,
  share,
})

function setup(options?: { minTime?: number; minShare?: number }) {
  const reported: Impression<string>[] = []
  const tracker = createImpressionTracker<string>(
    () => options,
    (impression) => reported.push(impression),
  )
  /** Feeds the same sightings every 100 ms from `from` to `to`. */
  const run = (from: number, to: number, sightings: Sighting<string>[], hidden = false): void => {
    for (let t = from; t <= to; t += 100) tracker.update(t, sightings, hidden)
  }
  return { reported, tracker, run }
}

describe('impressions', () => {
  it('reports an item that is half visible for 1.2 seconds exactly once', () => {
    const { reported, run } = setup()
    run(0, 1200, [sight(3, 0.5)])
    expect(reported).toHaveLength(1)
    expect(reported[0]).toMatchObject({ key: 3, slot: 3, repeat: false, duration: 1000 })
  })

  it('does not report an item that only flashes by', () => {
    const { reported, run, tracker } = setup()
    run(0, 400, [sight(3)])
    tracker.update(500, [], false)
    expect(reported).toHaveLength(0)
  })

  it('ignores items that are less visible than the threshold', () => {
    const { reported, run } = setup()
    run(0, 3000, [sight(3, 0.49)])
    expect(reported).toHaveLength(0)
  })

  it('reports one impression for a long visible period, not one per second', () => {
    const { reported, run } = setup()
    run(0, 10_000, [sight(3)])
    expect(reported).toHaveLength(1)
  })

  it('reports again after the item left and came back', () => {
    const { reported, run, tracker } = setup()
    run(0, 1500, [sight(3)])
    tracker.update(1600, [], false)
    run(1700, 3000, [sight(3)])
    expect(reported).toHaveLength(2)
  })

  it('marks loop repetitions', () => {
    const { reported, run } = setup()
    run(0, 1000, [sight(13, 1, 1)])
    expect(reported[0]).toMatchObject({ key: 3, slot: 13, repeat: true })
  })

  it('counts nothing while the document is hidden', () => {
    const { reported, run } = setup()
    run(0, 5000, [sight(3)], true)
    expect(reported).toHaveLength(0)
    // The visible period starts when the document is visible again.
    run(5000, 5900, [sight(3)])
    expect(reported).toHaveLength(0)
    run(6000, 6000, [sight(3)])
    expect(reported).toHaveLength(1)
  })

  it('returns when the next impression becomes due', () => {
    const { tracker } = setup({ minTime: 500 })
    expect(tracker.update(100, [sight(1)], false)).toBe(600)
    expect(tracker.update(600, [sight(1)], false)).toBe(Number.POSITIVE_INFINITY)
    expect(tracker.update(700, [], false)).toBe(Number.POSITIVE_INFINITY)
  })

  it('uses custom thresholds', () => {
    const { reported, run } = setup({ minTime: 200, minShare: 0.9 })
    run(0, 300, [sight(1, 0.95), sight(2, 0.8)])
    expect(reported.map((r) => r.slot)).toEqual([1])
  })
})
