import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToHtml } from '../server/server.ts'
import { createLaneFlow, type LaneFlow, type LaneFlowOptions } from './flow.ts'

interface Product {
  id: number
  ratio: number
}

const products = (count: number): Product[] =>
  Array.from({ length: count }, (_, id) => ({ id, ratio: 0.6 + ((id * 7919) % 97) / 97 }))

const frames = async (count = 3): Promise<void> => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.restoreAllMocks()
})

function host(dir = 'ltr'): HTMLElement {
  const el = document.createElement('div')
  el.dir = dir
  el.style.cssText = 'position:relative;width:800px;height:600px'
  document.body.append(el)
  cleanups.push(() => el.remove())
  return el
}

const base: LaneFlowOptions<Product> = {
  items: products(500),
  getKey: (p) => p.id,
  getAspectRatio: (p) => p.ratio,
  lanes: 4,
  gap: 10,
  overscan: 0,
  render: (cell, p) => {
    cell.dataset.key = String(p.id)
  },
}

function mount(
  parent: HTMLElement | ShadowRoot,
  options: Partial<LaneFlowOptions<Product>> = {},
): { flow: LaneFlow<Product>; root: HTMLElement } {
  const root = document.createElement('div')
  parent.append(root)
  const flow = createLaneFlow<Product>(root, { ...base, ...options })
  cleanups.unshift(() => flow.destroy())
  return { flow, root }
}

const cell = (root: ParentNode, key: number): HTMLElement =>
  root.querySelector(`[data-key="${key}"]`) as HTMLElement

/** Boxes of the cells in view by key, relative to the flow's edge where x starts. */
function boxes(root: HTMLElement): Map<string, { x: number; y: number }> {
  const view = root.getBoundingClientRect()
  const rtl = getComputedStyle(root).direction === 'rtl'
  const out = new Map<string, { x: number; y: number }>()
  for (const el of root.querySelectorAll<HTMLElement>('[data-key]')) {
    const r = el.getBoundingClientRect()
    if (
      r.right <= view.left ||
      r.left >= view.right ||
      r.bottom <= view.top ||
      r.top >= view.bottom
    )
      continue
    out.set(el.dataset.key as string, {
      x: rtl ? view.right - r.right : r.left - view.left,
      y: r.top - view.top,
    })
  }
  return out
}

function expectSameBoxes(a: ReturnType<typeof boxes>, b: ReturnType<typeof boxes>): void {
  expect(a.size).toBeGreaterThan(5)
  expect([...b.keys()].sort()).toEqual([...a.keys()].sort())
  for (const [key, box] of a) {
    expect(Math.abs((b.get(key)?.x ?? Number.NaN) - box.x)).toBeLessThan(2)
    expect(Math.abs((b.get(key)?.y ?? Number.NaN) - box.y)).toBeLessThan(2)
  }
}

describe('right-to-left pages', () => {
  // Overlay scrollbars or not, both directions measure from the same content box.
  for (const direction of ['horizontal', 'vertical'] as const)
    for (const loop of [false, true])
      it(`mirrors ${direction} lanes${loop ? ' while looping' : ''}`, async () => {
        const options = { direction, loop, exhausted: true, wheel: 'horizontal' as const }
        const ltr = mount(host(), options)
        const rtl = mount(host('rtl'), options)
        await frames()
        expectSameBoxes(boxes(ltr.root), boxes(rtl.root))
        for (const { flow } of [ltr, rtl]) flow.scrollTo({ index: 200 }, { align: 'center' })
        await frames()
        expect(boxes(rtl.root).has('200')).toBe(true)
        expectSameBoxes(boxes(ltr.root), boxes(rtl.root))
        expect(rtl.flow.getAnchor()?.key).toBe(ltr.flow.getAnchor()?.key)
      })

  it('scrolls forward with the mouse wheel in horizontal lanes', async () => {
    const { flow, root } = mount(host('rtl'), { direction: 'horizontal', wheel: 'horizontal' })
    await frames()
    root.dispatchEvent(new WheelEvent('wheel', { deltaY: 500, bubbles: true, cancelable: true }))
    await frames()
    expect(flow.inspect().viewStart).toBeCloseTo(500, 0)
    expect(root.scrollLeft).toBeCloseTo(-500, 0)
  })

  for (const engine of ['compositor', 'frame'] as const)
    it(`drifts toward the start with the ${engine} engine`, async () => {
      const { root } = mount(host('rtl'), {
        direction: 'horizontal',
        loop: true,
        exhausted: true,
        drift: { speed: 200, easing: 1, engine, pauseControl: 'none' },
      })
      await wait(100)
      const before = boxes(root)
      await wait(400)
      const after = boxes(root)
      const moved = [...after].filter(([key]) => before.has(key))
      expect(moved.length).toBeGreaterThan(3)
      // Toward the start is to the right.
      for (const [key, { x }] of moved) expect(x).toBeLessThan((before.get(key)?.x ?? 0) - 20)
    })

  it('takes over server-rendered cells without moving them', async () => {
    for (const direction of ['horizontal', 'vertical'] as const) {
      const parent = host('rtl')
      const options = { ...base, direction, scroller: 'self' as const }
      parent.innerHTML = renderToHtml(
        base.items,
        { ...options, count: 24, id: `rtl-${direction}` },
        () => '',
      )
      const root = parent.querySelector<HTMLElement>('[data-laneflow]') as HTMLElement
      for (const el of root.querySelectorAll<HTMLElement>('[data-laneflow-slot]'))
        el.dataset.key = el.dataset.laneflowSlot
      const before = boxes(root)
      const flow = createLaneFlow<Product>(root, options)
      cleanups.unshift(() => flow.destroy())
      const after = boxes(root)
      for (const key of after.keys()) if (!before.has(key)) after.delete(key)
      expectSameBoxes(before, after)
    }
  })
})

describe('hidden and shown again', () => {
  for (const loop of [false, true])
    it(`keeps the position${loop ? ' while looping' : ''} and renders nothing again`, async () => {
      const parent = host()
      const render = vi.fn(base.render)
      const { flow, root } = mount(parent, { loop, exhausted: true, render })
      flow.scrollTo({ index: 300 })
      await frames()
      const before = boxes(root)
      render.mockClear()
      parent.style.display = 'none'
      await frames(5)
      parent.style.display = ''
      await frames(5)
      expectSameBoxes(before, boxes(root))
      expect(render).not.toHaveBeenCalled()
    })

  it('keeps the first visible item when the size changed meanwhile', async () => {
    const parent = host()
    const { flow } = mount(parent)
    flow.scrollTo({ index: 300 })
    await frames()
    const key = flow.getAnchor()?.key
    parent.style.display = 'none'
    await frames(5)
    parent.style.width = '500px'
    parent.style.display = ''
    await frames(5)
    expect(flow.getAnchor()?.key).toBe(key)
  })

  it('keeps the position when items are appended while hidden', async () => {
    const parent = host()
    const { flow, root } = mount(parent)
    flow.scrollTo({ index: 300 })
    await frames()
    const before = boxes(root)
    parent.style.display = 'none'
    await frames(5)
    flow.update({ items: [...base.items, ...products(550).slice(500)] })
    flow.update({ gap: 11 })
    flow.update({ gap: 10 })
    await frames(5)
    parent.style.display = ''
    await frames(5)
    expectSameBoxes(before, boxes(root))
  })

  for (const engine of ['compositor', 'frame'] as const)
    it(`rests drift and impressions while hidden with the ${engine} engine`, async () => {
      const parent = host()
      const onImpression = vi.fn()
      const { flow } = mount(parent, {
        loop: true,
        exhausted: true,
        drift: { speed: 100, easing: 1, engine, pauseControl: 'none' },
        onImpression,
        impressions: { minTime: 300 },
      })
      await wait(100)
      parent.style.display = 'none'
      await frames(5)
      const position = (): number => {
        const { cells, viewStart } = flow.inspect()
        const first = cells.find(({ rect }) => rect.index === 5)
        return (first?.start ?? Number.NaN) - viewStart
      }
      const before = position()
      await wait(600)
      expect(position()).toBeCloseTo(before, 0)
      expect(onImpression).not.toHaveBeenCalled()
      parent.style.display = ''
      await wait(500)
      expect(position()).toBeLessThan(before - 15)
      expect(position()).toBeGreaterThan(before - 90)
    })
})

describe('inside a shadow tree', () => {
  function shadow(): {
    outer: HTMLElement
    parent: HTMLElement
    before: HTMLElement
    after: HTMLElement
  } {
    const button = (): HTMLElement => {
      const el = document.createElement('button')
      document.body.append(el)
      cleanups.push(() => el.remove())
      return el
    }
    const before = button()
    const outer = host()
    const after = button()
    const parent = document.createElement('div')
    parent.style.cssText = 'position:absolute;inset:0'
    outer.attachShadow({ mode: 'open' }).append(parent)
    return { outer, parent, before, after }
  }

  it('keeps the focused item mounted and focused while it scrolls away', async () => {
    const { outer, parent } = shadow()
    const { root } = mount(parent)
    await frames()
    cell(root, 0).focus()
    root.scrollTop = 5000
    await frames(4)
    expect(cell(root, 0)).not.toBeNull()
    expect(outer.shadowRoot?.activeElement).toBe(cell(root, 0))
  })

  it('moves focus to the item now there when the focused one is removed', async () => {
    const { outer, parent } = shadow()
    const { flow, root } = mount(parent)
    await frames()
    cell(root, 2).focus()
    flow.update({ items: base.items.filter((p) => p.id !== 2) })
    await frames()
    expect(outer.shadowRoot?.activeElement).toBe(cell(root, 3))
  })

  it('leaves the feed to the page around the shadow host', async () => {
    const { parent, before, after } = shadow()
    const { root } = mount(parent)
    await frames()
    const press = (key: string): void => {
      cell(root, 0).focus()
      cell(root, 0).dispatchEvent(
        new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true }),
      )
    }
    press('End')
    expect(document.activeElement).toBe(after)
    press('Home')
    expect(document.activeElement).toBe(before)
  })
})

describe('duplicate keys', () => {
  it('warns once with both indices', async () => {
    const onWarning = vi.fn()
    const items = products(20)
    items[3] = { id: 1, ratio: 1 }
    items[5] = { id: 1, ratio: 1 }
    mount(host(), { items, onWarning })
    await frames()
    expect(onWarning).toHaveBeenCalledTimes(1)
    expect(onWarning.mock.calls[0]?.[0].code).toBe('duplicate-key')
    expect(onWarning.mock.calls[0]?.[0].message).toMatch(/index 3 and 1 |index 1 and 3 /)
  })

  it('does not take loop repetitions for duplicates', async () => {
    const onWarning = vi.fn()
    mount(host(), { items: products(6), loop: true, exhausted: true, onWarning })
    await frames()
    expect(onWarning).not.toHaveBeenCalled()
  })
})

describe('options changed after the start', () => {
  it('applies `rem` and `getLabel` to mounted cells', async () => {
    const { flow, root } = mount(host(), { rem: 10, getExtra: (_p, _i, { rem }) => rem })
    await frames()
    const height = cell(root, 0).offsetHeight
    flow.update({ rem: 60, getLabel: (p) => `Item ${p.id}` })
    expect(cell(root, 0).offsetHeight).toBe(height + 50)
    expect(cell(root, 0).getAttribute('aria-label')).toBe('Item 0')
    flow.update({ getLabel: undefined })
    expect(cell(root, 0).hasAttribute('aria-label')).toBe(false)
  })
})
