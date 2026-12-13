import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { computeLayout, createLayout } from './layout.ts'
import type { ItemRect, LayoutOptions } from './types.ts'

interface Item {
  id: number
  ratio: number
  extra: number
}

const options = (overrides: Partial<LayoutOptions<Item>> = {}): LayoutOptions<Item> => ({
  getKey: (item) => item.id,
  getAspectRatio: (item) => item.ratio,
  getExtra: (item) => item.extra,
  gap: 12,
  lanes: { 0: 2, 600: 3, 1000: 5 },
  onWarning: () => {},
  ...overrides,
})

const makeItems = (count: number, seed = 1): Item[] =>
  Array.from({ length: count }, (_, id) => ({
    id,
    ratio: 0.5 + (((id + seed) * 7919) % 1000) / 600,
    extra: ((id + seed) * 31) % 3 === 0 ? 48 : 0,
  }))

const intersects = (r: ItemRect, start: number, end: number) => r.y + r.height > start && r.y < end

describe('windowed queries', () => {
  it('returns exactly the items intersecting the range, ordered by slot', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 300 }),
        fc.double({ min: 0, max: 1500, noNaN: true }),
        fc.double({ min: -200, max: 20_000, noNaN: true }),
        fc.double({ min: 1, max: 3000, noNaN: true }),
        (count, width, start, length) => {
          const list = makeItems(count)
          const layout = createLayout(options())
          layout.setCrossSize(width)
          layout.setItems(list)
          const got = layout.query(start, start + length)
          const all = computeLayout(list, options(), width).rects
          const expected = all.filter((r) => intersects(r, start, start + length))
          expect(got.map((r) => r.slot)).toEqual(expected.map((r) => r.index))
          expect(got).toEqual(expected.map((r) => ({ ...r, slot: r.index, cycle: 0 })))
        },
      ),
      { numRuns: 500 },
    )
  })

  it('places lazily: a query near the start does not place the whole list', () => {
    const layout = createLayout(options())
    layout.setCrossSize(1200)
    layout.setItems(makeItems(100_000))
    layout.query(0, 800)
    const placed = layout.placedSlots
    expect(placed?.first).toBe(0)
    expect(placed?.last).toBeLessThan(100)
    expect(layout.complete).toBe(false)
    expect(Number.isFinite(layout.contentSize)).toBe(true)
  })

  it('estimates the content size until every item is placed, then reports it exactly', () => {
    const list = makeItems(1000)
    const layout = createLayout(options())
    layout.setCrossSize(1200)
    layout.setItems(list)
    layout.query(0, 1000)
    const estimate = layout.contentSize
    const exact = computeLayout(list, options(), 1200).contentSize
    expect(Math.abs(estimate - exact) / exact).toBeLessThan(0.25)
    layout.getRect(999)
    expect(layout.complete).toBe(true)
    expect(layout.contentSize).toBe(exact)
  })

  it('has a per-query cost independent of the item count', () => {
    const median = (count: number): number => {
      const layout = createLayout(options())
      layout.setCrossSize(1200)
      layout.setItems(makeItems(count))
      layout.query(0, 60_000) // warm up: place the measured region once
      const samples: number[] = []
      for (let round = 0; round < 15; round++) {
        const t0 = performance.now()
        for (let i = 0; i < 400; i++) layout.query(40_000 + i * 7, 41_000 + i * 7)
        samples.push(performance.now() - t0)
      }
      samples.sort((a, b) => a - b)
      return samples[Math.floor(samples.length / 2)] as number
    }
    median(1_000)
    median(100_000)
    const small = median(1_000)
    const large = median(100_000)
    // Lane lookups are logarithmic in the placed range. Linear growth would be ~100x here,
    // so a generous bound keeps shared CI runners from flaking while still catching it.
    expect(large / small).toBeLessThan(4)
  })
})
