import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createLayout } from './layout.ts'
import type { ItemRect, LayoutOptions } from './types.ts'

interface Item {
  id: number
  ratio: number
  extra: number
}

const options = (over: Partial<LayoutOptions<Item>> = {}): LayoutOptions<Item> => ({
  getKey: (item) => item.id,
  getAspectRatio: (item) => item.ratio,
  getExtra: (item) => item.extra,
  placement: 'round-robin',
  lanes: 3,
  gap: 10,
  ...over,
})

const makeItems = (count: number): Item[] =>
  Array.from({ length: count }, (_, id) => ({
    id,
    ratio: 0.5 + ((id * 37) % 17) / 10,
    extra: id % 3 ? 0 : 40,
  }))

const main = (rect: ItemRect): number => rect.y
const mainEnd = (rect: ItemRect): number => rect.y + rect.height

describe('round-robin placement', () => {
  it('puts slot s into lane s mod lanes, stacked with exact gaps', () => {
    const layout = createLayout(options({ padding: 8 }))
    layout.setCrossSize(336)
    layout.setItems(makeItems(10))
    expect(layout.placement).toBe('round-robin')
    expect(layout.laneSize).toBe(100)
    const rects = layout.query(0, 100_000)
    expect(rects.map((r) => r.slot)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    for (const rect of rects) {
      expect(rect.lane).toBe(rect.slot % 3)
      expect(rect.x).toBe(8 + rect.lane * 110)
      const item = makeItems(10)[rect.index] as Item
      expect(rect.height).toBeCloseTo(100 / item.ratio + item.extra, 9)
      const above = rects.find((r) => r.slot === rect.slot - 3)
      expect(main(rect)).toBeCloseTo(above ? mainEnd(above) + 10 : 8, 9)
    }
    const ends = [0, 1, 2].map((lane) =>
      Math.max(...rects.filter((r) => r.lane === lane).map(mainEnd)),
    )
    expect(layout.contentSize).toBeCloseTo(Math.max(...ends) + 8, 9)
    expect(layout.complete).toBe(true)
  })

  it('keeps every placed position when items are appended', () => {
    const layout = createLayout(options())
    layout.setCrossSize(640)
    const items = makeItems(30)
    layout.setItems(items.slice(0, 20))
    const before = layout.query(0, 100_000)
    layout.setItems(items)
    const after = layout.query(0, 100_000)
    expect(after.slice(0, 20)).toEqual(before)
  })

  it('answers lane queries like a brute-force scan, in and out of loops', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 1, max: 7 }),
        fc.boolean(),
        fc.double({ min: -1e7, max: 1e7, noNaN: true }),
        fc.double({ min: 1, max: 3000, noNaN: true }),
        (count, lanes, loop, start, length) => {
          const layout = createLayout(options({ lanes, loop }))
          layout.setCrossSize(900)
          layout.setItems(makeItems(count))
          layout.setExhausted(true)
          const end = start + length
          for (let lane = 0; lane < layout.laneCount; lane++) {
            const got = layout.queryLane(lane, start, end)
            // Brute force: walk the lane from a slot known to be before the range.
            const expected: ItemRect[] = []
            if (loop) {
              let slot = lane
              let rect = layout.getRect(slot) as ItemRect
              while (main(rect) > start) {
                slot -= layout.laneCount
                rect = layout.getRect(slot) as ItemRect
              }
              while (main(rect) < end) {
                if (mainEnd(rect) > start) expected.push(rect)
                slot += layout.laneCount
                rect = layout.getRect(slot) as ItemRect
              }
            } else {
              for (let slot = lane; slot < count; slot += layout.laneCount) {
                const rect = layout.getRect(slot) as ItemRect
                if (mainEnd(rect) > start && main(rect) < end) expected.push(rect)
              }
            }
            expect(got.map((r) => r.slot)).toEqual(expected.map((r) => r.slot))
          }
        },
      ),
      { numRuns: 300 },
    )
  })

  it('repeats each looping lane with a fixed period', () => {
    const layout = createLayout(options({ loop: true, lanes: 4 }))
    layout.setCrossSize(1000)
    layout.setItems(makeItems(6))
    layout.setExhausted(true)
    // 6 items in 4 lanes: each lane repeats after 6 / gcd(6, 4) = 3 entries, 12 slots.
    for (let slot = -20; slot < 20; slot++) {
      const a = layout.getRect(slot) as ItemRect
      const b = layout.getRect(slot + 12) as ItemRect
      const c = layout.getRect(slot + 12 * 1_000_000) as ItemRect
      expect(b.index).toBe(a.index)
      expect(b.lane).toBe(a.lane)
      const period = main(b) - main(a)
      expect(main(c) - main(a)).toBeCloseTo(period * 1_000_000, 0)
    }
  })

  it('reaches positions far away without placing anything in between', () => {
    const reach = (): number => {
      const layout = createLayout(options({ loop: true }))
      layout.setCrossSize(900)
      layout.setItems(makeItems(500))
      layout.setExhausted(true)
      const t0 = performance.now()
      const far = layout.queryLane(1, 5e9, 5e9 + 2000)
      const elapsed = performance.now() - t0
      expect(far.length).toBeGreaterThan(0)
      expect(far.every((r) => r.lane === 1 && mainEnd(r) > 5e9 && main(r) < 5e9 + 2000)).toBe(true)
      expect(layout.evict(0, 1)).toBe(0)
      return elapsed
    }
    // Placing millions of items in between takes seconds every time; a busy
    // machine slows down single attempts only.
    expect(Math.min(reach(), reach(), reach())).toBeLessThan(50)
  })

  it('keeps opposite lanes covered after a week at 40 px/s without storing anything', () => {
    const layout = createLayout(options({ loop: true, lanes: 2 }))
    layout.setCrossSize(800)
    layout.setItems(makeItems(120))
    layout.setExhausted(true)
    const week = 40 * 60 * 60 * 24 * 7
    for (let step = 0; step <= 100; step++) {
      const drifted = (week * step) / 100
      // Lane 0 moved forward, lane 1 backward; both views span 1000px.
      for (const [lane, offset] of [
        [0, -drifted],
        [1, drifted],
      ] as const) {
        const rects = layout.queryLane(lane, -offset, 1000 - offset)
        expect(rects.length).toBeGreaterThan(0)
        expect(main(rects[0] as ItemRect)).toBeLessThanOrEqual(-offset + 10)
        expect(mainEnd(rects.at(-1) as ItemRect) + 10).toBeGreaterThanOrEqual(1000 - offset)
        for (let i = 1; i < rects.length; i++) {
          expect(main(rects[i] as ItemRect)).toBeCloseTo(mainEnd(rects[i - 1] as ItemRect) + 10, 3)
        }
      }
    }
    expect(layout.placedSlots).toBeUndefined()
  })

  it('rebases by exactly the given distance while looping', () => {
    const layout = createLayout(options({ loop: true }))
    layout.setCrossSize(900)
    layout.setItems(makeItems(50))
    layout.setExhausted(true)
    const before = layout.getRect(4000) as ItemRect
    const delta = layout.rebase(main(before) - 7)
    expect(delta).toBeCloseTo(main(before) - 7, 6)
    expect(main(layout.getRect(4000) as ItemRect)).toBeCloseTo(7, 6)
  })

  it('does not rebase without looping', () => {
    const layout = createLayout(options())
    layout.setCrossSize(900)
    layout.setItems(makeItems(50))
    expect(layout.rebase(500)).toBe(0)
  })

  it('handles empty items and zero size without hanging', () => {
    const layout = createLayout(options({ loop: true, gap: 0 }))
    layout.setItems([])
    layout.setExhausted(true)
    expect(layout.query(0, 1000)).toEqual([])
    layout.setItems(makeItems(3).map((item) => ({ ...item, extra: 0 })))
    layout.setCrossSize(0)
    expect(layout.query(0, 1000)).toEqual([])
    expect(layout.contentSize).toBe(Number.POSITIVE_INFINITY)
  })

  it('works horizontally', () => {
    const layout = createLayout(options({ direction: 'horizontal', lanes: 2, gap: 0 }))
    layout.setCrossSize(200)
    layout.setItems([{ id: 1, ratio: 2, extra: 0 }])
    expect(layout.getRect(0)).toMatchObject({ x: 0, y: 0, width: 200, height: 100 })
  })
})

describe('round-robin lazy measuring', () => {
  it('measures only the items the first screen needs', () => {
    let measured = 0
    const layout = createLayout(
      options({
        getAspectRatio: (item) => {
          measured++
          return item.ratio
        },
      }),
    )
    layout.setCrossSize(320)
    layout.setItems(makeItems(100_000))
    const rects = layout.query(0, 800)
    expect(rects.length).toBeGreaterThan(3)
    expect(measured).toBeLessThan(400)
    expect(layout.complete).toBe(false)
    expect(layout.contentSize).toBeGreaterThan(800)
  })

  it('keeps measured items when items are appended', () => {
    let measured = 0
    const layout = createLayout(
      options({
        getAspectRatio: (item) => {
          measured++
          return item.ratio
        },
      }),
    )
    layout.setCrossSize(320)
    const items = makeItems(10_000)
    layout.setItems(items)
    layout.query(0, 20_000)
    const before = measured
    layout.setItems([...items, ...makeItems(11_000).slice(10_000)])
    layout.query(0, 20_000)
    expect(measured).toBe(before)
  })

  it('places the same as a fresh layout, however items arrive and ranges are queried', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 60 }), { minLength: 1, maxLength: 6 }),
        fc.array(fc.tuple(fc.integer({ min: 0, max: 30_000 }), fc.integer({ min: 1, max: 4000 })), {
          minLength: 1,
          maxLength: 6,
        }),
        fc.integer({ min: 1, max: 5 }),
        fc.boolean(),
        (pages, ranges, lanes, loop) => {
          const total = pages.reduce((sum, page) => sum + page, 0)
          const all = makeItems(total)
          const incremental = createLayout(options({ lanes, loop }))
          incremental.setCrossSize(600)
          let loaded = 0
          for (const [i, page] of pages.entries()) {
            loaded += page
            incremental.setItems(all.slice(0, loaded))
            const [start, length] = ranges[i % ranges.length] ?? [0, 100]
            incremental.query(start, start + length)
          }
          incremental.setExhausted(true)
          const fresh = createLayout(options({ lanes, loop }))
          fresh.setCrossSize(600)
          fresh.setItems(all)
          fresh.setExhausted(true)
          for (const [start, length] of ranges) {
            expect(incremental.query(start, start + length)).toEqual(
              fresh.query(start, start + length),
            )
          }
          expect(incremental.complete).toBe(fresh.complete)
          if (!loop) {
            incremental.query(0, Number.MAX_SAFE_INTEGER / 4)
            fresh.query(0, Number.MAX_SAFE_INTEGER / 4)
            expect(incremental.contentSize).toBe(fresh.contentSize)
          }
        },
      ),
    )
  })
})
