import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createLayout } from './layout.ts'
import type { ItemRect, LayoutOptions } from './types.ts'

interface Item {
  id: string
  ratio: number
  extra: number
}

const makeItems = (count: number): Item[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    ratio: 0.6 + ((i * 37) % 11) / 8,
    extra: i % 4 === 0 ? 64 : 0,
  }))

const options = (overrides: Partial<LayoutOptions<Item>> = {}): LayoutOptions<Item> => ({
  getKey: (item) => item.id,
  getAspectRatio: (item) => item.ratio,
  getExtra: (item) => item.extra,
  gap: 16,
  lanes: 4,
  loop: true,
  onWarning: () => {},
  ...overrides,
})

/** Checks that neighbours in each lane are exactly one gap apart, across seams. */
function expectSeamless(rects: ItemRect[], gap: number): void {
  const byLane = new Map<number, ItemRect[]>()
  for (const r of rects) byLane.set(r.lane, [...(byLane.get(r.lane) ?? []), r])
  for (const lane of byLane.values()) {
    lane.sort((a, b) => a.y - b.y)
    for (let k = 1; k < lane.length; k++) {
      const prev = lane[k - 1] as ItemRect
      const curr = lane[k] as ItemRect
      expect(Math.abs(curr.y - (prev.y + prev.height) - gap)).toBeLessThan(1e-6)
    }
  }
}

function looping(count: number, overrides: Partial<LayoutOptions<Item>> = {}) {
  const layout = createLayout(options(overrides))
  layout.setCrossSize(1000)
  layout.setItems(makeItems(count))
  layout.setExhausted(true)
  return layout
}

describe('spec: looping', () => {
  describe('Requirement: Seamless repetition', () => {
    it('Scenario: End of a 500-item catalog', () => {
      const layout = looping(500)
      const last = layout.getRect(499) as ItemRect
      const rects = layout.query(last.y - 2000, last.y + 4000)
      const first = rects.find((r) => r.slot === 500)
      expect(first).toMatchObject({ index: 0, key: 'p0', cycle: 1 })
      expectSeamless(rects, 16)
      // Repetitions continue for as long as needed.
      expect(layout.getRect(1_234)).toMatchObject({ index: 234, cycle: 2 })
    })

    it('places the first repetition into the lane that is shortest at that moment', () => {
      const layout = looping(10)
      layout.getRect(9)
      const ends = [0, 1, 2, 3].map((lane) => {
        const slots = layout.getLaneSlots(lane)
        const r = layout.getRect(slots[slots.length - 1] as number) as ItemRect
        return r.y + r.height
      })
      const shortest = ends.indexOf(Math.min(...ends))
      expect(layout.getRect(10)?.lane).toBe(shortest)
    })
  })

  describe('Requirement: Looping in both directions', () => {
    it('Scenario: Lane drifting backward', () => {
      const layout = looping(50)
      const rects = layout.query(-3000, 1000)
      const before = rects.filter((r) => r.slot < 0)
      expect(before.length).toBeGreaterThan(0)
      expect(before.find((r) => r.slot === -1)).toMatchObject({ index: 49, key: 'p49', cycle: -1 })
      expect(Math.min(...rects.map((r) => r.y))).toBeLessThan(-2000)
      expectSeamless(rects, 16)
    })

    it('fills every lane before the start, even with very different item sizes', async () => {
      await fc.assert(
        fc.property(
          fc.array(fc.double({ min: 0.1, max: 10, noNaN: true }), { minLength: 1, maxLength: 40 }),
          fc.integer({ min: 1, max: 6 }),
          (ratios, lanes) => {
            const list = ratios.map((ratio, i) => ({ id: `r${i}`, ratio, extra: 0 }))
            const layout = createLayout(options({ lanes }))
            layout.setCrossSize(900)
            layout.setItems(list)
            layout.setExhausted(true)
            const rects = layout.query(-5000, 5000)
            for (let lane = 0; lane < lanes; lane++) {
              const laneRects = rects.filter((r) => r.lane === lane)
              // Each lane is covered up to the range: the next item would start outside it.
              expect(Math.min(...laneRects.map((r) => r.y)) - 16).toBeLessThanOrEqual(-5000)
              expect(Math.max(...laneRects.map((r) => r.y + r.height)) + 16).toBeGreaterThanOrEqual(
                5000,
              )
            }
            expectSeamless(rects, 16)
          },
        ),
        { numRuns: 300 },
      )
    })
  })

  describe('Requirement: Loading before looping', () => {
    it('Scenario: Source still has pages', () => {
      const layout = createLayout(options())
      layout.setCrossSize(1000)
      layout.setItems(makeItems(30))
      expect(layout.looping).toBe(false)
      expect(layout.query(-1000, 1e6).map((r) => r.slot)).toEqual(
        Array.from({ length: 30 }, (_, i) => i),
      )
      expect(layout.getRect(30)).toBeUndefined()
      expect(layout.contentSize).toBeLessThan(Number.POSITIVE_INFINITY)
    })

    it('starts repeating once the source is exhausted, and stops when it is not', () => {
      const layout = createLayout(options())
      layout.setCrossSize(1000)
      layout.setItems(makeItems(30))
      layout.setExhausted(true)
      expect(layout.looping).toBe(true)
      expect(layout.getRect(45)?.index).toBe(15)
      expect(layout.contentSize).toBe(Number.POSITIVE_INFINITY)
      layout.setExhausted(false)
      expect(layout.getRect(45)).toBeUndefined()
      expect(layout.getRect(-1)).toBeUndefined()
    })

    it('replaces repetitions with real items when more items arrive', () => {
      const layout = looping(20)
      const before = layout.getRect(19)
      layout.getRect(60)
      const more = [...makeItems(20), { id: 'new', ratio: 1, extra: 0 }]
      layout.setExhausted(false)
      layout.setItems(more)
      expect(layout.getRect(19)).toEqual(before)
      expect(layout.getRect(20)).toMatchObject({ key: 'new', cycle: 0 })
    })
  })

  describe('Requirement: Distinct identity of repeated items', () => {
    it('Scenario: Same item visible twice', () => {
      const layout = looping(6, { lanes: 4 })
      const rects = layout.query(0, 3000)
      const slots = rects.map((r) => r.slot)
      expect(new Set(slots).size).toBe(slots.length)
      const zeros = rects.filter((r) => r.index === 0)
      expect(zeros.length).toBeGreaterThan(1)
      expect(new Set(zeros.map((r) => `${r.key}:${r.cycle}`)).size).toBe(zeros.length)
    })
  })

  it('never loops an empty list and never crashes', () => {
    const layout = createLayout(options())
    layout.setCrossSize(1000)
    layout.setItems([])
    layout.setExhausted(true)
    expect(layout.looping).toBe(false)
    expect(layout.query(-1000, 1000)).toEqual([])
    expect(layout.getRect(0)).toBeUndefined()
  })

  it('keeps the strip anchored when the lane count changes while looping', () => {
    const layout = createLayout(options({ lanes: { 0: 2, 900: 4 } }))
    layout.setCrossSize(1000)
    layout.setItems(makeItems(40))
    layout.setExhausted(true)
    layout.query(50_000, 51_000)
    layout.evict(49_000, 52_000)
    const anchor = layout.placedSlots?.first as number
    layout.setCrossSize(800)
    expect(layout.laneCount).toBe(2)
    expect(layout.placedSlots).toBeUndefined()
    const rect = layout.getRect(anchor + 3)
    expect(rect?.index).toBe((anchor + 3) % 40)
    expectSeamless(layout.query(-2000, 2000), 16)
  })
})

describe('spec: looping, Requirement: Unbounded running time', () => {
  it('Scenario: Screen running for a week (simulated)', () => {
    const layout = looping(300, { lanes: 5 })
    const speed = 60 // px per second
    const seconds = 7 * 24 * 60 * 60
    const step = 1000 // px per simulated frame batch
    const viewport = 1080
    let position = 0
    let travelled = 0
    let maxPlaced = 0
    let maxAbsolute = 0
    while (travelled < speed * seconds) {
      position += step
      travelled += step
      const rects = layout.query(position - 200, position + viewport + 200)
      for (const r of rects) maxAbsolute = Math.max(maxAbsolute, Math.abs(r.y))
      if (position > 50_000) position -= layout.rebase(position)
      layout.evict(position - 3000, position + viewport + 3000)
      const placed = layout.placedSlots
      if (placed) maxPlaced = Math.max(maxPlaced, placed.last - placed.first + 1)
    }
    const rects = layout.query(position, position + viewport)
    expect(rects.length).toBeGreaterThan(0)
    expectSeamless(layout.query(position - 2000, position + 3000), 16)
    // Coordinates stay small and the number of remembered slots stays bounded.
    expect(maxAbsolute).toBeLessThan(100_000)
    expect(maxPlaced).toBeLessThan(400)
    expect(rects[0]?.cycle).toBeGreaterThan(1000)
  })

  it('rebase keeps relative positions and returns the distance moved', () => {
    const layout = looping(80)
    const before = layout.query(5000, 7000)
    const delta = layout.rebase(6000)
    expect(delta).toBeGreaterThan(5000)
    expect(delta).toBeLessThanOrEqual(6000)
    const after = layout.query(5000 - delta, 7000 - delta)
    for (const r of before) {
      const moved = after.find((a) => a.slot === r.slot)
      expect(moved?.y).toBeCloseTo(r.y - delta, 6)
    }
  })

  it('places evicted slots again seamlessly when scrolling back', () => {
    const layout = looping(40)
    layout.query(0, 20_000)
    expect(layout.evict(15_000, 21_000)).toBeGreaterThan(0)
    expect(layout.placedSlots?.first).toBeGreaterThan(0)
    expectSeamless(layout.query(-5000, 21_000), 16)
  })

  it('does not evict without looping', () => {
    const layout = createLayout(options({ loop: false }))
    layout.setCrossSize(1000)
    layout.setItems(makeItems(100))
    layout.query(0, 1e6)
    expect(layout.evict(5000, 6000)).toBe(0)
    expect(layout.placedSlots).toEqual({ first: 0, last: 99 })
  })
})
