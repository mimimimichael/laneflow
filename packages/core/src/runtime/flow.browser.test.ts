import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LayoutWarning } from '../layout/types.ts'
import { createLaneFlow, type LaneFlow, type LaneFlowOptions } from './flow.ts'

interface Product {
  id: number
  ratio: number
}

const products = (count: number, from = 0): Product[] =>
  Array.from({ length: count }, (_, i) => ({
    id: from + i,
    ratio: 0.6 + (((from + i) * 7919) % 97) / 97,
  }))

const frames = async (count = 2): Promise<void> => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  scrollTo(0, 0)
})

function host(width = 800, height = 600): HTMLElement {
  const el = document.createElement('div')
  el.style.cssText = `position:relative;width:${width}px;height:${height}px`
  document.body.append(el)
  cleanups.push(() => el.remove())
  return el
}

function mount(
  parent: HTMLElement,
  options: Partial<LaneFlowOptions<Product>> = {},
): { flow: LaneFlow<Product>; root: HTMLElement } {
  const root = document.createElement('div')
  parent.append(root)
  const flow = createLaneFlow<Product>(root, {
    items: products(1000),
    getKey: (p) => p.id,
    getAspectRatio: (p) => p.ratio,
    lanes: 4,
    gap: 10,
    overscan: 0,
    render: (cell, p) => {
      cell.dataset.key = String(p.id)
      cell.textContent = String(p.id)
    },
    ...options,
  })
  cleanups.unshift(() => flow.destroy())
  return { flow, root }
}

/**
 * Asserts a position within 2px. Browsers round scroll offsets (WebKit to
 * whole pixels), so an anchored item may land up to one pixel off per
 * rounded scroll write; anything larger is a real jump.
 */
const expectNear = (actual: number | undefined, expected: number): void => {
  expect(Math.abs((actual ?? Number.NaN) - expected)).toBeLessThan(2)
}

const cellsOf = (root: HTMLElement): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('[data-key]'),
]
const cell = (root: HTMLElement, key: number): HTMLElement | null =>
  root.querySelector(`[data-key="${key}"]`)

/** Key of the visible item whose top edge is closest to the top of the viewport. */
function firstVisible(root: HTMLElement, viewTop: number): number {
  let best: HTMLElement | undefined
  let distance = Number.POSITIVE_INFINITY
  for (const el of cellsOf(root)) {
    const r = el.getBoundingClientRect()
    if (r.bottom <= viewTop + 1 || Math.abs(r.top - viewTop) >= distance) continue
    best = el
    distance = Math.abs(r.top - viewTop)
  }
  return Number(best?.dataset.key)
}

/**
 * Every rendered cell touches the view, except up to five read-ahead items
 * after it, kept for screen reader browse mode.
 */
function expectInView(cells: HTMLElement[], top: number, bottom: number): void {
  const after = cells.filter((el) => el.getBoundingClientRect().top >= bottom)
  const before = cells.filter((el) => el.getBoundingClientRect().bottom <= top)
  expect(before).toEqual([])
  expect(after.length).toBeLessThanOrEqual(5)
}

describe('self scroller', () => {
  it('renders only items near the viewport for 100,000 items', async () => {
    const { root } = mount(host(), { items: products(100_000) })
    root.scrollTop = 2_000_000
    await frames()
    const rendered = cellsOf(root)
    expect(rendered.length).toBeGreaterThan(0)
    // 4 lanes, 600px view, items at least ~120px tall: a few dozen at most.
    expect(rendered.length).toBeLessThan(60)
    const view = root.getBoundingClientRect()
    expectInView(rendered, view.top, view.bottom)
  })

  it('moves every lane by the same amount when the user scrolls', async () => {
    const { root } = mount(host())
    root.scrollTop = 1000
    await frames()
    const before = new Map(
      cellsOf(root).map((el) => [el.dataset.key, el.getBoundingClientRect().top]),
    )
    root.scrollTop = 1200
    await frames()
    let compared = 0
    for (const el of cellsOf(root)) {
      const top = before.get(el.dataset.key)
      if (top === undefined) continue
      expect(el.getBoundingClientRect().top).toBeCloseTo(top - 200, 0)
      compared++
    }
    expect(compared).toBeGreaterThan(4)
  })

  it('scrolls only its own element, not the page', async () => {
    const spacer = document.createElement('div')
    spacer.style.height = '3000px'
    document.body.append(spacer)
    cleanups.push(() => spacer.remove())
    const { root } = mount(host())
    root.scrollTop = 500
    await frames()
    expect(scrollY).toBe(0)
    expect(root.scrollTop).toBe(500)
  })

  it('keeps the first visible item in place when the lane count changes', async () => {
    const parent = host(800, 600)
    const { root, flow } = mount(parent, { lanes: { 0: 1, 400: 2, 600: 3, 780: 4 } })
    expect(flow.layout.laneCount).toBe(4)
    const target = flow.layout.getRect(240)
    if (!target) throw new Error('slot 240 must exist')
    root.scrollTop = target.y
    await frames()
    expect(firstVisible(root, root.getBoundingClientRect().top)).toBe(240)
    parent.style.width = '700px'
    await frames(3)
    expect(flow.layout.laneCount).toBe(3)
    const top = cell(root, 240)?.getBoundingClientRect().top
    expectNear(top, root.getBoundingClientRect().top)
  })

  it('keeps a focused item mounted after it leaves the viewport', async () => {
    const { root } = mount(host(), {
      render: (el, p) => {
        el.dataset.key = String(p.id)
        el.innerHTML = `<button>${p.id}</button>`
      },
    })
    await frames()
    const button = cell(root, 0)?.querySelector('button')
    button?.focus()
    expect(document.activeElement).toBe(button)
    root.scrollTop = 20_000
    await frames()
    expect(cell(root, 0)).not.toBeNull()
    expect(document.activeElement).toBe(button)
    expect(cellsOf(root).length).toBeLessThan(40)
  })

  it('calls release before removing a cell', async () => {
    const release = vi.fn()
    const { root } = mount(host(), { release })
    await frames()
    root.scrollTop = 20_000
    await frames()
    expect(release).toHaveBeenCalled()
    expect(release.mock.calls.some(([, item]) => (item as Product).id === 0)).toBe(true)
  })

  it('rebases the scroll position while looping without moving the content', async () => {
    const { root, flow } = mount(host(), { items: products(200), loop: true, exhausted: true })
    await frames()
    expect(flow.layout.looping).toBe(true)
    const start = root.scrollTop
    root.scrollTop = start + 300_000
    await frames()
    const key = firstVisible(root, root.getBoundingClientRect().top)
    const top = cell(root, key)?.getBoundingClientRect().top as number
    await new Promise((resolve) => setTimeout(resolve, 300))
    await frames()
    expect(Math.abs(root.scrollTop - start)).toBeLessThan(10_000)
    expectNear(cell(root, key)?.getBoundingClientRect().top, top)
  })

  it('sizes the looping scroll area to keep the scrollbar thumb usable', async () => {
    const { root } = mount(host(800, 600), { items: products(200), loop: true, exhausted: true })
    await frames()
    // 50 viewports: a thumb pixel moves the content by tens of pixels, not thousands.
    expect(root.scrollHeight).toBe(30_000)
    expect(root.scrollTop).toBe(15_000)
  })

  it('leaves the scroll position where the user left it, away from the edges', async () => {
    const { root } = mount(host(), { items: products(200), loop: true, exhausted: true })
    await frames()
    const start = root.scrollTop
    root.scrollTop = start + 9000
    await frames()
    const key = firstVisible(root, root.getBoundingClientRect().top)
    const top = cell(root, key)?.getBoundingClientRect().top as number
    await new Promise((resolve) => setTimeout(resolve, 300))
    await frames()
    expect(root.scrollTop).toBe(start + 9000)
    expectNear(cell(root, key)?.getBoundingClientRect().top, top)
  })

  it('does not move the scroll position while a pointer is down', async () => {
    const { root } = mount(host(), { items: products(200), loop: true, exhausted: true })
    await frames()
    const start = root.scrollTop
    root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
    root.scrollTop = root.scrollHeight
    await frames()
    const edge = root.scrollTop
    const key = firstVisible(root, root.getBoundingClientRect().top)
    const top = cell(root, key)?.getBoundingClientRect().top as number
    root.dispatchEvent(new Event('scrollend'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await frames()
    expect(root.scrollTop).toBe(edge)
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse' }))
    await frames()
    expect(Math.abs(root.scrollTop - start)).toBeLessThan(2000)
    expectNear(cell(root, key)?.getBoundingClientRect().top, top)
  })

  it('loops backwards with the user scroll', async () => {
    const { root } = mount(host(), { items: products(50), loop: true, exhausted: true })
    await frames()
    root.scrollTop -= 5000
    await frames()
    const rendered = cellsOf(root)
    expect(rendered.length).toBeGreaterThan(4)
    const view = root.getBoundingClientRect()
    expect(rendered.some((el) => el.getBoundingClientRect().top <= view.top + 1)).toBe(true)
  })
})

describe('infinite loading', () => {
  it('requests once when the end comes within the threshold', async () => {
    const onEndReached = vi.fn()
    const { root } = mount(host(), { items: products(40), onEndReached })
    await frames()
    // 40 items in 4 lanes are about 2,000px tall; the end is more than a viewport away.
    expect(onEndReached).not.toHaveBeenCalled()
    root.scrollTop = root.scrollHeight
    await frames()
    expect(onEndReached).toHaveBeenCalledTimes(1)
  })

  it('makes only one request while the user scrolls back and forth', async () => {
    const onEndReached = vi.fn()
    const { root } = mount(host(), { items: products(40), onEndReached })
    for (let i = 0; i < 6; i++) {
      root.scrollTop = i % 2 ? 0 : root.scrollHeight
      await frames()
    }
    expect(onEndReached).toHaveBeenCalledTimes(1)
  })

  it('requests again once new items arrive', async () => {
    const onEndReached = vi.fn()
    const { root, flow } = mount(host(), { items: products(40), onEndReached })
    root.scrollTop = root.scrollHeight
    await frames()
    flow.update({ items: products(60) })
    root.scrollTop = root.scrollHeight
    await frames()
    expect(onEndReached).toHaveBeenCalledTimes(2)
  })

  it('allows the next request after a rejected one', async () => {
    let fail = true
    const onEndReached = vi.fn(() => (fail ? Promise.reject(new Error('offline')) : undefined))
    const { root } = mount(host(), { items: products(40), onEndReached })
    root.scrollTop = root.scrollHeight
    await frames(3)
    const failed = onEndReached.mock.calls.length
    expect(failed).toBeGreaterThanOrEqual(1)
    // No retry storm while nothing moves.
    await frames(5)
    expect(onEndReached).toHaveBeenCalledTimes(failed)
    fail = false
    root.scrollTop -= 10
    await frames()
    expect(onEndReached).toHaveBeenCalledTimes(failed + 1)
    root.scrollTop -= 10
    await frames()
    expect(onEndReached).toHaveBeenCalledTimes(failed + 1)
  })

  it('stops requesting once the source is exhausted', async () => {
    const onEndReached = vi.fn()
    const { root } = mount(host(), { items: products(40), onEndReached, exhausted: true })
    root.scrollTop = root.scrollHeight
    await frames()
    expect(onEndReached).not.toHaveBeenCalled()
  })

  it('starts looping when the source is exhausted', async () => {
    const { root, flow } = mount(host(), { items: products(40), loop: true })
    expect(flow.layout.looping).toBe(false)
    root.scrollTop = 300
    await frames()
    const key = firstVisible(root, root.getBoundingClientRect().top)
    const top = cell(root, key)?.getBoundingClientRect().top as number
    flow.update({ exhausted: true })
    await frames()
    expect(flow.layout.looping).toBe(true)
    expectNear(cell(root, key)?.getBoundingClientRect().top, top)
  })
})

describe('wheel handling in horizontal lanes', () => {
  const wheel = (target: HTMLElement, init: WheelEventInit): WheelEvent => {
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }
  const tallPage = (): void => {
    const spacer = document.createElement('div')
    spacer.style.height = '5000px'
    document.body.append(spacer)
    cleanups.push(() => spacer.remove())
  }
  const horizontal = (wheelMode?: 'auto' | 'native' | 'horizontal'): HTMLElement =>
    mount(host(800, 400), { direction: 'horizontal', lanes: 2, wheel: wheelMode }).root

  it('redirects a mouse wheel when the page cannot scroll vertically', async () => {
    const root = horizontal()
    await frames()
    const event = wheel(root, { deltaY: 100 })
    expect(event.defaultPrevented).toBe(true)
    expect(root.scrollLeft).toBe(100)
  })

  it('leaves the wheel to a page that scrolls vertically', async () => {
    tallPage()
    const root = horizontal()
    await frames()
    const event = wheel(root, { deltaY: 100 })
    expect(event.defaultPrevented).toBe(false)
    expect(root.scrollLeft).toBe(0)
  })

  it('keeps sideways trackpad swipes native', async () => {
    const root = horizontal()
    await frames()
    expect(wheel(root, { deltaX: 30, deltaY: 4 }).defaultPrevented).toBe(false)
  })

  it('never touches zoom gestures', async () => {
    const root = horizontal('horizontal')
    await frames()
    expect(wheel(root, { deltaY: 100, ctrlKey: true }).defaultPrevented).toBe(false)
    expect(wheel(root, { deltaY: 100, metaKey: true }).defaultPrevented).toBe(false)
  })

  it('never redirects in native mode', async () => {
    const root = horizontal('native')
    await frames()
    expect(wheel(root, { deltaY: 100 }).defaultPrevented).toBe(false)
  })

  it('always redirects pure vertical deltas in horizontal mode', async () => {
    tallPage()
    const root = horizontal('horizontal')
    await frames()
    expect(wheel(root, { deltaY: 3, deltaMode: 1 }).defaultPrevented).toBe(true)
    expect(root.scrollLeft).toBe(48)
  })

  it('does not handle the wheel for vertical lanes', async () => {
    const { root } = mount(host())
    await frames()
    expect(wheel(root, { deltaY: 100 }).defaultPrevented).toBe(false)
  })
})

describe('window scroller', () => {
  function page(): { header: HTMLElement; parent: HTMLElement } {
    const header = document.createElement('header')
    header.style.height = '300px'
    const parent = document.createElement('div')
    parent.style.width = '800px'
    document.body.prepend(header, parent)
    cleanups.push(() => {
      header.remove()
      parent.remove()
    })
    return { header, parent }
  }

  it('scrolls the header away and the items with the page', async () => {
    const { header, parent } = page()
    const { root } = mount(parent, { scroller: 'window' })
    await frames()
    expect(root.getBoundingClientRect().height).toBeGreaterThan(5000)
    scrollTo(0, 2000)
    await frames()
    expect(header.getBoundingClientRect().bottom).toBeLessThan(0)
    const rendered = cellsOf(root)
    expect(rendered.length).toBeGreaterThan(4)
    expectInView(rendered, 0, innerHeight)
  })

  it('moves every lane by the same amount when the page scrolls', async () => {
    const { parent } = page()
    const { root } = mount(parent, { scroller: 'window' })
    scrollTo(0, 1500)
    await frames()
    const before = new Map(
      cellsOf(root).map((el) => [el.dataset.key, el.getBoundingClientRect().top]),
    )
    scrollTo(0, 1700)
    await frames()
    let compared = 0
    for (const el of cellsOf(root)) {
      const top = before.get(el.dataset.key)
      if (top === undefined) continue
      expect(el.getBoundingClientRect().top).toBeCloseTo(top - 200, 0)
      compared++
    }
    expect(compared).toBeGreaterThan(4)
  })

  it('keeps the rendered items matching the viewport when a banner above grows', async () => {
    const { header, parent } = page()
    const { root } = mount(parent, { scroller: 'window' })
    scrollTo(0, 3000)
    await frames()
    header.style.height = '420px'
    await frames(3)
    const rendered = cellsOf(root)
    const covered = rendered.some((el) => el.getBoundingClientRect().top <= 1)
    expect(covered).toBe(true)
    expectInView(rendered, 0, innerHeight)
  })

  it('keeps the first visible item in place when the lane count changes', async () => {
    const { parent } = page()
    const { root, flow } = mount(parent, { scroller: 'window', lanes: { 0: 1, 600: 3, 780: 4 } })
    const target = flow.layout.getRect(240)
    if (!target) throw new Error('slot 240 must exist')
    scrollTo(0, root.getBoundingClientRect().top + scrollY + target.y)
    await frames()
    expect(firstVisible(root, 0)).toBe(240)
    parent.style.width = '700px'
    await frames(3)
    expect(flow.layout.laneCount).toBe(3)
    expectNear(cell(root, 240)?.getBoundingClientRect().top, 0)
  })

  it('falls back to self with a warning for horizontal lanes', async () => {
    const warnings: LayoutWarning[] = []
    const { root } = mount(host(), {
      scroller: 'window',
      direction: 'horizontal',
      onWarning: (w) => warnings.push(w),
    })
    await frames()
    expect(warnings.map((w) => w.code)).toContain('unsupported-scroller')
    expect(getComputedStyle(root).overflowX).toBe('auto')
  })
})

describe('lifecycle', () => {
  it('restores the element on destroy', async () => {
    const parent = host()
    const root = document.createElement('div')
    root.style.color = 'red'
    parent.append(root)
    const flow = createLaneFlow<Product>(root, {
      items: products(10),
      getKey: (p) => p.id,
      getAspectRatio: (p) => p.ratio,
      render: () => {},
    })
    await frames()
    flow.destroy()
    expect(root.childElementCount).toBe(0)
    expect(root.style.cssText).toBe('color: red;')
  })
})

describe('hydrate: false', () => {
  it('leaves server content alone and renders into its own content element', () => {
    const parent = host()
    const root = document.createElement('div')
    root.innerHTML = '<div data-laneflow-content><div data-laneflow-slot="0">server</div></div>'
    parent.append(root)
    const server = root.firstElementChild
    const flow = createLaneFlow<Product>(root, {
      items: products(50),
      getKey: (p) => p.id,
      getAspectRatio: (p) => p.ratio,
      lanes: 4,
      hydrate: false,
      render: (cell, p) => {
        cell.textContent = String(p.id)
      },
    })
    cleanups.unshift(() => flow.destroy())
    const contents = root.querySelectorAll(':scope > [data-laneflow-content]')
    expect(contents).toHaveLength(2)
    expect(contents[0]).toBe(server)
    expect(server?.textContent).toBe('server')
    expect(contents[1]?.querySelector('[data-laneflow-slot="0"]')?.textContent).toBe('0')
  })
})
