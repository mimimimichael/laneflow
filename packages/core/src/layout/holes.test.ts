import { describe, expect, it } from 'vitest'
import { renderServerLayout } from '../server/server.ts'
import { computeLayout, createLayout } from './layout.ts'
import type { LayoutOptions, LayoutWarning, Placement } from './types.ts'

interface Item {
  id: number
  ratio: number
}

const items = (count: number): Item[] =>
  Array.from({ length: count }, (_, id) => ({ id, ratio: 0.5 + ((id * 7919) % 97) / 60 }))

/** Throws when a callback receives a missing entry. */
const strict = (warnings: LayoutWarning[] = []): LayoutOptions<Item> => ({
  getKey: (item, index) => {
    if (item == null) throw new Error(`getKey got ${String(item)} at ${index}`)
    return item.id
  },
  getAspectRatio: (item) => item.ratio,
  getExtra: (item) => (item.id % 2) * 20,
  lanes: 3,
  gap: 12,
  onWarning: (w) => warnings.push(w),
})

const withHoles = (list: Item[]): Item[] => {
  const out: (Item | null | undefined)[] = []
  list.forEach((item, i) => {
    if (i % 3 === 1) out.push(i % 2 ? null : undefined)
    out.push(item)
  })
  return out as Item[]
}

describe('missing items', () => {
  for (const placement of ['balanced', 'round-robin'] as Placement[]) {
    it(`skips null and undefined entries without a slot, space or gap (${placement})`, () => {
      const warnings: LayoutWarning[] = []
      const list = items(40)
      const holey = withHoles(list)
      const dense = computeLayout(list, { ...strict(), placement }, 1000)
      const result = computeLayout(holey, { ...strict(warnings), placement }, 1000)
      expect(result.rects.length).toBe(40)
      expect(result.contentSize).toBe(dense.contentSize)
      result.rects.forEach((rect, i) => {
        const { index, ...rest } = rect
        const { index: denseIndex, ...expected } = dense.rects[i] as typeof rect
        expect(rest).toEqual(expected)
        expect(holey[index]).toBe(list[denseIndex])
      })
      expect(warnings.map((w) => w.code)).toEqual(['invalid-item'])
      expect(warnings[0]?.index).toBe(1)
    })
  }

  it('passes the index in the items array to every callback', () => {
    const indices: number[] = []
    const holey = [null, ...items(3), undefined] as unknown as Item[]
    computeLayout(
      holey,
      {
        ...strict(),
        getAspectRatio: (item, index) => {
          indices.push(index)
          return item.ratio
        },
      },
      600,
    )
    expect(indices).toEqual([1, 2, 3])
  })

  it('repeats only the present items while looping', () => {
    const layout = createLayout({ ...strict(), loop: true })
    layout.setCrossSize(900)
    layout.setItems([null, ...items(4), null] as unknown as Item[])
    layout.setExhausted(true)
    expect(layout.itemCount).toBe(4)
    const rects = [4, 5, 8, -1].map((slot) => layout.getRect(slot))
    expect(rects.map((r) => [r?.index, r?.cycle])).toEqual([
      [1, 1],
      [2, 1],
      [1, 2],
      [4, -1],
    ])
  })

  it('keeps placement when an item is appended after a missing entry', () => {
    const layout = createLayout(strict())
    layout.setCrossSize(900)
    const list = [...items(30), null] as unknown as Item[]
    layout.setItems(list)
    const before = layout.query(0, 50_000)
    layout.setItems([...list, { id: 30, ratio: 1 }])
    expect(layout.query(0, 50_000).slice(0, before.length)).toEqual(before)
    expect(layout.getRect(30)?.index).toBe(31)
  })

  it('renders the first present items on the server with the indices of the items array', () => {
    const holey = [null, ...items(5)] as unknown as Item[]
    const { cells, css } = renderServerLayout(holey, { ...strict(), count: 3, exhausted: true })
    expect(cells.map((c) => [c.index, c.attributes['data-laneflow-slot']])).toEqual([
      [1, '0'],
      [2, '1'],
      [3, '2'],
    ])
    expect(cells.map((c) => c.attributes['aria-posinset'])).toEqual(['1', '2', '3'])
    expect(cells[0]?.attributes['aria-setsize']).toBe('5')
    expect(css).toContain('[data-laneflow-slot="2"]')
    expect(css).not.toContain('[data-laneflow-slot="3"]')
  })
})

describe('lanes too narrow', () => {
  it('warns once when lanes would be under a pixel across', () => {
    const warnings: LayoutWarning[] = []
    const layout = createLayout(strict(warnings))
    layout.setCrossSize(0)
    layout.setCrossSize(900)
    expect(warnings).toEqual([])
    layout.setCrossSize(30) // (30 - 2 * 12) / 3 = 2px: still fine
    layout.setCrossSize(25)
    layout.setCrossSize(20)
    expect(warnings.map((w) => w.code)).toEqual(['lanes-too-narrow'])
    expect(warnings[0]?.message).toContain('25px')
  })

  it('warns when options make lanes too narrow', () => {
    const warnings: LayoutWarning[] = []
    const layout = createLayout(strict(warnings))
    layout.setCrossSize(300)
    layout.setOptions({ ...strict(warnings), gap: 150 })
    expect(warnings.map((w) => w.code)).toEqual(['lanes-too-narrow'])
  })
})
