import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { resolveLaneRange } from './lanes.ts'
import { computeLayout, createLayout } from './layout.ts'
import type { ItemRect, LayoutOptions } from './types.ts'

interface Item {
  id: number
  ratio: number
  extra: number
}

const EPSILON = 1e-6

const validItems = fc
  .array(
    fc.record({
      ratio: fc.double({ min: 0.05, max: 20, noNaN: true }),
      extra: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 300, noNaN: true })),
    }),
    { maxLength: 60 },
  )
  .map((list) => list.map((item, id) => ({ ...item, id })))

const lanesConfig = fc.oneof(
  fc.integer({ min: 1, max: 8 }),
  fc
    .uniqueArray(fc.integer({ min: 0, max: 3000 }), { minLength: 1, maxLength: 6 })
    .chain((mins) =>
      fc
        .array(fc.integer({ min: 1, max: 8 }), { minLength: mins.length, maxLength: mins.length })
        .map((counts) => Object.fromEntries(mins.map((min, i) => [min, counts[i] as number]))),
    ),
)

const scenario = fc.record({
  items: validItems,
  lanes: lanesConfig,
  gap: fc.double({ min: 0, max: 48, noNaN: true }),
  padding: fc.double({ min: 0, max: 48, noNaN: true }),
  crossSize: fc.double({ min: 0, max: 4000, noNaN: true }),
  direction: fc.constantFrom('vertical' as const, 'horizontal' as const),
})

type Scenario = typeof scenario extends fc.Arbitrary<infer S> ? S : never

const optionsFor = (s: Scenario): LayoutOptions<Item> => ({
  getKey: (item) => item.id,
  getAspectRatio: (item) => item.ratio,
  getExtra: (item) => item.extra,
  lanes: s.lanes,
  gap: s.gap,
  padding: s.padding,
  direction: s.direction,
  onWarning: () => {},
})

const main = (r: ItemRect, vertical: boolean) =>
  vertical ? { start: r.y, size: r.height } : { start: r.x, size: r.width }
const cross = (r: ItemRect, vertical: boolean) =>
  vertical ? { start: r.x, size: r.width } : { start: r.y, size: r.height }

const overlaps = (a: ItemRect, b: ItemRect) =>
  a.x + a.width > b.x + EPSILON &&
  b.x + b.width > a.x + EPSILON &&
  a.y + a.height > b.y + EPSILON &&
  b.y + b.height > a.y + EPSILON

// Hundreds of generated layouts per test take seconds, more on a busy machine.
describe('layout invariants (property-based)', { timeout: 30_000 }, () => {
  it('never overlaps items, keeps exact gaps and stays inside the content', async () => {
    await fc.assert(
      fc.property(scenario, (s) => {
        const vertical = s.direction === 'vertical'
        const result = computeLayout(s.items, optionsFor(s), s.crossSize)
        const { rects, laneSize, contentSize } = result
        expect(rects).toHaveLength(s.items.length)

        for (const r of rects) {
          for (const v of [r.x, r.y, r.width, r.height]) expect(Number.isFinite(v)).toBe(true)
          expect(r.lane).toBeGreaterThanOrEqual(0)
          expect(r.lane).toBeLessThan(result.laneCount)
          expect(cross(r, vertical).size).toBeCloseTo(laneSize, 9)
          const m = main(r, vertical)
          expect(m.start + m.size).toBeLessThanOrEqual(
            contentSize - s.padding + 1e-6 * contentSize + EPSILON,
          )
        }

        if (laneSize > 0) {
          for (let i = 0; i < rects.length; i++) {
            for (let j = i + 1; j < rects.length; j++) {
              const a = rects[i] as ItemRect
              const b = rects[j] as ItemRect
              const zeroSized = main(a, vertical).size === 0 || main(b, vertical).size === 0
              if (!zeroSized) expect(overlaps(a, b)).toBe(false)
            }
          }
        }

        // Within a lane, neighbours are exactly one gap apart (within a device pixel).
        const byLane = new Map<number, ItemRect[]>()
        for (const r of rects) byLane.set(r.lane, [...(byLane.get(r.lane) ?? []), r])
        for (const laneRects of byLane.values()) {
          laneRects.forEach((r, k) => {
            const prev = laneRects[k - 1]
            if (!prev) {
              expect(main(r, vertical).start).toBeCloseTo(s.padding, 6)
              return
            }
            const distance =
              main(r, vertical).start - (main(prev, vertical).start + main(prev, vertical).size)
            expect(Math.abs(distance - s.gap)).toBeLessThan(0.5)
          })
        }
      }),
      { numRuns: 10_000 },
    )
  })

  it('is deterministic and keeps lanes for any size within the same lane range', async () => {
    await fc.assert(
      fc.property(scenario, fc.double({ min: 0, max: 1, noNaN: true }), (s, t) => {
        const range = resolveLaneRange(s.lanes, s.crossSize)
        const max = Number.isFinite(range.max) ? range.max - 1e-6 : range.min + 5000
        const other = range.min + t * (max - range.min)
        const a = computeLayout(s.items, optionsFor(s), s.crossSize)
        const b = computeLayout(s.items, optionsFor(s), s.crossSize)
        const c = computeLayout(s.items, optionsFor(s), other)
        expect(b).toEqual(a)
        expect(c.laneCount).toBe(a.laneCount)
        expect(c.rects.map((r) => r.lane)).toEqual(a.rects.map((r) => r.lane))
      }),
      { numRuns: 2_000 },
    )
  })

  it('appending in any number of steps equals laying out all items at once', async () => {
    await fc.assert(
      fc.property(scenario, fc.array(fc.nat(), { maxLength: 5 }), (s, cuts) => {
        const layout = createLayout(optionsFor(s))
        layout.setCrossSize(s.crossSize)
        const points = [...new Set(cuts.map((c) => c % (s.items.length + 1)))].sort((x, y) => x - y)
        for (const point of [...points, s.items.length]) {
          layout.setItems(s.items.slice(0, point))
          layout.getRect(point - 1)
        }
        const fresh = computeLayout(s.items, optionsFor(s), s.crossSize)
        expect(s.items.map((_, i) => layout.getRect(i))).toEqual(fresh.rects)
        expect(layout.contentSize).toBe(fresh.contentSize)
      }),
      { numRuns: 2_000 },
    )
  })

  it('produces finite positions for arbitrary, including invalid, input', async () => {
    const anyNumber = fc.oneof(
      fc.double(),
      fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, -0),
    )
    await fc.assert(
      fc.property(
        fc.array(fc.record({ ratio: anyNumber, extra: anyNumber }), { maxLength: 30 }),
        fc.oneof(anyNumber, fc.dictionary(fc.nat().map(String), anyNumber)),
        anyNumber,
        anyNumber,
        anyNumber,
        (raw, lanes, gap, padding, crossSize) => {
          const list = raw.map((item, id) => ({ ...item, id }))
          const result = computeLayout(
            list,
            {
              getKey: (item) => item.id,
              getAspectRatio: (item) => item.ratio,
              getExtra: (item) => item.extra,
              lanes: lanes as LayoutOptions<Item>['lanes'],
              gap,
              padding,
              onWarning: () => {},
            },
            crossSize,
          )
          expect(result.laneCount).toBeGreaterThanOrEqual(1)
          expect(Number.isFinite(result.contentSize)).toBe(true)
          for (const r of result.rects) {
            for (const v of [r.x, r.y, r.width, r.height]) expect(Number.isFinite(v)).toBe(true)
          }
        },
      ),
      { numRuns: 2_000 },
    )
  })
})
