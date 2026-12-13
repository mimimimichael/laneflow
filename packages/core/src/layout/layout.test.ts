import { describe, expect, it, vi } from 'vitest'
import { computeLayout, createLayout } from './layout.ts'
import type { LayoutOptions, LayoutWarning } from './types.ts'

interface Item {
  id: string
  ratio: number
  extra?: number
}

const items = (ratios: number[], extra?: number): Item[] =>
  ratios.map((ratio, i) => ({ id: `i${i}`, ratio, ...(extra === undefined ? {} : { extra }) }))

/** Places every item of a finite layout. */
const placeAll = (layout: { itemCount: number; getRect(slot: number): unknown }) => {
  layout.getRect(layout.itemCount - 1)
}

const base: LayoutOptions<Item> = {
  getKey: (item) => item.id,
  getAspectRatio: (item) => item.ratio,
  getExtra: (item) => item.extra ?? 0,
  gap: 0,
}

describe('spec: item-sizing', () => {
  describe('Requirement: Ratio-based item size', () => {
    it('Scenario: Vertical lane, ratio only', () => {
      const { rects } = computeLayout(items([3 / 2]), base, 300)
      expect(rects[0]).toMatchObject({ width: 300, height: 200 })
    })

    it('Scenario: Horizontal lane, ratio only', () => {
      const { rects } = computeLayout(items([3 / 2]), { ...base, direction: 'horizontal' }, 200)
      expect(rects[0]).toMatchObject({ width: 300, height: 200 })
    })
  })

  describe('Requirement: Extras that follow the root font size', () => {
    it('Scenario: Extra in rem', () => {
      const options = {
        ...base,
        getExtra: (_: Item, __: number, { rem }: { rem: number }) => 1.5 * rem,
      }
      expect(computeLayout(items([1]), options, 300).rects[0]).toMatchObject({ height: 324 })
      expect(computeLayout(items([1]), { ...options, rem: 20 }, 300).rects[0]).toMatchObject({
        height: 330,
      })
    })
  })

  describe('Requirement: Extra size', () => {
    it('Scenario: Vertical product tile with caption', () => {
      const { rects } = computeLayout(items([1], 72), base, 300)
      expect(rects[0]).toMatchObject({ width: 300, height: 372 })
    })

    it('Scenario: Lane width changes', () => {
      const layout = createLayout(base)
      layout.setItems(items([1], 72))
      layout.setCrossSize(300)
      expect(layout.getRect(0)?.height).toBe(372)
      layout.setCrossSize(400)
      expect(layout.getRect(0)?.height).toBe(472)
    })

    it('Scenario: Horizontal lane with extra size', () => {
      const { rects } = computeLayout(items([1], 40), { ...base, direction: 'horizontal' }, 200)
      expect(rects[0]).toMatchObject({ width: 240, height: 200 })
    })
  })

  describe('Requirement: Invalid sizing input', () => {
    it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
      'Scenario: Zero, negative or non-numeric ratio (%s)',
      (ratio) => {
        const warnings: LayoutWarning[] = []
        const { rects, contentSize } = computeLayout(
          [{ id: 'bad', ratio }, ...items([1, 2])],
          { ...base, lanes: 2, onWarning: (w) => warnings.push(w) },
          600,
        )
        for (const rect of rects) {
          for (const value of [rect.x, rect.y, rect.width, rect.height]) {
            expect(Number.isFinite(value)).toBe(true)
          }
        }
        expect(Number.isFinite(contentSize)).toBe(true)
        expect(warnings).toEqual([
          expect.objectContaining({ code: 'invalid-aspect-ratio', key: 'bad', index: 0 }),
        ])
      },
    )

    it('Scenario: Non-numeric ratio from untyped data', () => {
      const warnings: LayoutWarning[] = []
      const { rects } = computeLayout(
        [{ id: 'str', ratio: '1.5' as unknown as number }],
        { ...base, onWarning: (w) => warnings.push(w) },
        300,
      )
      expect(rects[0]).toMatchObject({ width: 300, height: 300 })
      expect(warnings[0]?.code).toBe('invalid-aspect-ratio')
    })

    it('Scenario: Negative extra size', () => {
      const warnings: LayoutWarning[] = []
      const { rects } = computeLayout(
        items([1], -10),
        { ...base, onWarning: (w) => warnings.push(w) },
        300,
      )
      expect(rects[0]).toMatchObject({ width: 300, height: 300 })
      expect(warnings).toEqual([expect.objectContaining({ code: 'invalid-extra', key: 'i0' })])
    })

    it('warns once per item, not on every relayout', () => {
      const onWarning = vi.fn()
      const layout = createLayout({ ...base, onWarning })
      const list = [{ id: 'bad', ratio: 0 }]
      layout.setItems(list)
      layout.setCrossSize(300)
      placeAll(layout)
      layout.setCrossSize(500)
      placeAll(layout)
      layout.setItems([...list, ...items([1])])
      placeAll(layout)
      expect(onWarning).toHaveBeenCalledTimes(1)
    })

    it('falls back to console.warn in development', () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      computeLayout(
        [{ id: 'bad', ratio: -1 }],
        { getKey: (i) => i.id, getAspectRatio: (i) => i.ratio },
        300,
      )
      expect(spy).toHaveBeenCalledWith(expect.stringContaining('[laneflow] Item "bad"'))
      spy.mockRestore()
    })
  })

  describe('Requirement: Pixel-stable sizes', () => {
    it('Scenario: Long lane', () => {
      const ratios = Array.from({ length: 10_000 }, (_, i) => 0.37 + ((i * 7919) % 1000) / 613)
      const gap = 13
      const { rects } = computeLayout(items(ratios), { ...base, gap }, 333.3)
      for (let i = 1; i < rects.length; i++) {
        const prev = rects[i - 1]
        const curr = rects[i]
        if (!prev || !curr) throw new Error('missing rect')
        expect(Math.abs(curr.y - (prev.y + prev.height) - gap)).toBeLessThan(0.5)
      }
    })
  })
})

describe('spec: lane-layout', () => {
  describe('Requirement: Lane direction', () => {
    it('Scenario: Switch from vertical to horizontal', () => {
      const layout = createLayout({ ...base, lanes: 2 })
      layout.setItems(items([1, 2, 0.5]))
      layout.setCrossSize(400)
      expect(layout.getRect(0)).toMatchObject({ x: 0, y: 0, width: 200, height: 200 })
      layout.setOptions({ ...base, lanes: 2, direction: 'horizontal' })
      expect(layout.direction).toBe('horizontal')
      expect(layout.getRect(0)).toMatchObject({ x: 0, y: 0, width: 200, height: 200 })
      expect(layout.getRect(1)).toMatchObject({ x: 0, y: 200, width: 400, height: 200 })
    })
  })

  describe('Requirement: Responsive lane count', () => {
    const lanes = { 480: 2, 720: 3 }

    it('Scenario: Container grows past a breakpoint', () => {
      const layout = createLayout({ ...base, lanes })
      layout.setItems(items([1, 1, 1, 1]))
      layout.setCrossSize(600)
      expect(layout.laneCount).toBe(2)
      layout.setCrossSize(800)
      expect(layout.laneCount).toBe(3)
    })

    it('Scenario: No breakpoint matches', () => {
      const { laneCount, rects } = computeLayout(items([1, 1]), { ...base, lanes }, 300)
      expect(laneCount).toBe(1)
      expect(rects[1]).toMatchObject({ x: 0, y: 300 })
    })

    it('uses the exact breakpoint boundary as inclusive', () => {
      expect(computeLayout([], { ...base, lanes }, 720).laneCount).toBe(3)
      expect(computeLayout([], { ...base, lanes }, 719.9).laneCount).toBe(2)
    })

    it('treats invalid lane counts as 1 and warns', () => {
      const warnings: LayoutWarning[] = []
      const result = computeLayout(
        items([1]),
        { ...base, lanes: { 0: 0, 500: Number.NaN }, onWarning: (w) => warnings.push(w) },
        600,
      )
      expect(result.laneCount).toBe(1)
      expect(warnings.every((w) => w.code === 'invalid-lane-count')).toBe(true)
      expect(warnings.length).toBe(2)
    })

    it('clamps huge lane counts', () => {
      const warnings: LayoutWarning[] = []
      const result = computeLayout(
        [],
        { ...base, lanes: 1e300, onWarning: (w) => warnings.push(w) },
        900,
      )
      expect(result.laneCount).toBe(256)
      expect(warnings[0]?.code).toBe('invalid-lane-count')
    })

    it('floors fractional lane counts', () => {
      expect(computeLayout([], { ...base, lanes: 3.7 }, 900).laneCount).toBe(3)
    })

    it('handles zero, negative and non-finite container sizes', () => {
      for (const size of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
        const { rects, contentSize } = computeLayout(
          items([1, 2]),
          { ...base, lanes: { 0: 2 } },
          size,
        )
        expect(rects.every((r) => Number.isFinite(r.x + r.y + r.width + r.height))).toBe(true)
        expect(Number.isFinite(contentSize)).toBe(true)
      }
    })
  })

  describe('Requirement: Gaps', () => {
    it('Scenario: Gap between items', () => {
      const { rects } = computeLayout(items([1, 1]), { ...base, gap: 16 }, 300)
      expect((rects[1]?.y ?? 0) - ((rects[0]?.y ?? 0) + (rects[0]?.height ?? 0))).toBe(16)
    })

    it('separates lanes by the gap and applies padding around the content', () => {
      const { rects, laneSize, contentSize } = computeLayout(
        items([1, 1]),
        { ...base, lanes: 2, gap: 20, padding: 10 },
        420,
      )
      expect(laneSize).toBe(190)
      expect(rects[0]).toMatchObject({ x: 10, y: 10 })
      expect(rects[1]).toMatchObject({ x: 220, y: 10 })
      expect(contentSize).toBe(210)
    })
  })

  describe('Requirement: Shortest-lane placement', () => {
    it('Scenario: Even distribution', () => {
      const layout = createLayout({ ...base, lanes: 3 })
      layout.setCrossSize(900)
      layout.setItems(items([1, 1, 1, 1, 1, 1]))
      placeAll(layout)
      expect([0, 1, 2, 3, 4, 5].map((i) => layout.getLane(i))).toEqual([0, 1, 2, 0, 1, 2])
      expect(layout.getLaneSlots(1)).toEqual([1, 4])
    })

    it('places the next item into the shortest lane', () => {
      // lane 0 gets a tall item, so the next two go to lane 1.
      const { rects } = computeLayout(items([0.25, 1, 1, 1]), { ...base, lanes: 2 }, 600)
      expect(rects.map((r) => r.lane)).toEqual([0, 1, 1, 1])
    })

    it('Scenario: Determinism', () => {
      const list = items([1.3, 0.7, 2, 0.5, 1, 1.1, 0.9])
      const a = computeLayout(list, { ...base, lanes: 3 }, 777)
      const b = computeLayout(list, { ...base, lanes: 3 }, 777)
      expect(a.rects).toEqual(b.rects)
      const c = computeLayout(list, { ...base, lanes: 3 }, 1111)
      expect(c.rects.map((r) => r.lane)).toEqual(a.rects.map((r) => r.lane))
    })
  })

  describe('Requirement: Stable lanes while resizing', () => {
    const lanes = { 0: 1, 480: 2, 720: 3, 960: 4 }
    const list = items([1.4, 0.6, 1, 2.2, 0.8, 1.1, 0.5, 1.9, 1, 0.7], 48)

    it('Scenario: Resize within a breakpoint', () => {
      const layout = createLayout({ ...base, gap: 16, lanes })
      layout.setItems(list)
      layout.setCrossSize(730)
      const before = list.map((_, i) => layout.getLane(i))
      layout.setCrossSize(950)
      expect(list.map((_, i) => layout.getLane(i))).toEqual(before)
      expect(layout.laneCount).toBe(3)
    })

    it('Scenario: Resize across a breakpoint', () => {
      const layout = createLayout({ ...base, gap: 16, lanes })
      layout.setItems(list)
      layout.setCrossSize(950)
      layout.setCrossSize(1000)
      placeAll(layout)
      expect(layout.laneCount).toBe(4)
      const fresh = computeLayout(list, { ...base, gap: 16, lanes }, 1000)
      expect(list.map((_, i) => layout.getLane(i))).toEqual(fresh.rects.map((r) => r.lane))
    })
  })

  describe('Requirement: Fewer items than lanes', () => {
    it('Scenario: Two items, five lanes', () => {
      const layout = createLayout({ ...base, lanes: 5 })
      layout.setCrossSize(1000)
      layout.setItems(items([1, 1]))
      placeAll(layout)
      expect([layout.getLane(0), layout.getLane(1)]).toEqual([0, 1])
      expect([2, 3, 4].map((l) => layout.getLaneSlots(l).length)).toEqual([0, 0, 0])
      expect(layout.contentSize).toBe(200)
    })

    it('Scenario: Empty item list', () => {
      const result = computeLayout([], { ...base, lanes: 3, padding: 8 }, 900)
      expect(result.rects).toEqual([])
      expect(result.contentSize).toBe(16)
    })
  })

  describe('Requirement: Stable layout when items are appended', () => {
    it('Scenario: Next page loaded', () => {
      const first = items(Array.from({ length: 100 }, (_, i) => 0.5 + (i % 7) / 4))
      const more = Array.from({ length: 50 }, (_, i) => ({ id: `n${i}`, ratio: 0.6 + (i % 5) / 3 }))
      const layout = createLayout({ ...base, lanes: 4, gap: 12 })
      layout.setCrossSize(1000)
      layout.setItems(first)
      const before = first.map((_, i) => layout.getRect(i))
      layout.setItems([...first, ...more])
      expect(first.map((_, i) => layout.getRect(i))).toEqual(before)
      expect(layout.itemCount).toBe(150)
    })
  })
})

describe('accessor caching', () => {
  it('calls accessors once per item across appends and resizes', () => {
    const getAspectRatio = vi.fn((item: Item) => item.ratio)
    const getExtra = vi.fn((item: Item) => item.extra ?? 0)
    const getKey = vi.fn((item: Item) => item.id)
    const layout = createLayout({ getKey, getAspectRatio, getExtra, lanes: { 0: 2, 800: 3 } })
    const first = items([1, 2, 3])
    layout.setItems(first)
    layout.setCrossSize(600)
    placeAll(layout)
    layout.setCrossSize(900)
    placeAll(layout)
    layout.setItems([...first, { id: 'x', ratio: 1 }])
    placeAll(layout)
    expect(getAspectRatio).toHaveBeenCalledTimes(4)
    expect(getExtra).toHaveBeenCalledTimes(4)
    expect(getKey).toHaveBeenCalledTimes(4)
  })

  it('re-places from the first changed key and reuses measures by key', () => {
    const getAspectRatio = vi.fn((item: Item) => item.ratio)
    const layout = createLayout({ ...base, getAspectRatio, lanes: 2 })
    layout.setCrossSize(400)
    const [a, b, c] = items([1, 2, 0.5]) as [Item, Item, Item]
    layout.setItems([a, b, c])
    placeAll(layout)
    layout.setItems([a, c, b])
    placeAll(layout)
    expect(getAspectRatio).toHaveBeenCalledTimes(3)
    const fresh = computeLayout([a, c, b], { ...base, lanes: 2 }, 400)
    expect([0, 1, 2].map((i) => layout.getRect(i))).toEqual(fresh.rects)
  })

  it('handles shrinking the item list', () => {
    const layout = createLayout({ ...base, lanes: 2 })
    layout.setCrossSize(400)
    const list = items([1, 1, 1, 1])
    layout.setItems(list)
    placeAll(layout)
    layout.setItems(list.slice(0, 1))
    expect(layout.itemCount).toBe(1)
    expect(layout.getRect(1)).toBeUndefined()
    expect(layout.contentSize).toBe(200)
    layout.setItems(list)
    placeAll(layout)
    expect(layout.getLane(1)).toBe(1)
  })

  it('returns undefined for out-of-range rects', () => {
    const layout = createLayout(base)
    expect(layout.getRect(-1)).toBeUndefined()
    expect(layout.getRect(0)).toBeUndefined()
    expect(layout.getRect(0.5)).toBeUndefined()
    expect(layout.getLane(3)).toBe(-1)
    expect(layout.getLaneSlots(9)).toEqual([])
  })
})
