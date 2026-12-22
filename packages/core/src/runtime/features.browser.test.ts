import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Impression } from '../impressions/impressions.ts'
import { createLaneFlow, type LaneFlow, type LaneFlowOptions } from './flow.ts'

interface Product {
  id: string
  ratio: number
}

const products = (count: number): Product[] =>
  Array.from({ length: count }, (_, i) => ({ id: `sku-${i}`, ratio: 0.6 + ((i * 7919) % 97) / 97 }))

const frames = async (count = 2): Promise<void> => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.restoreAllMocks()
})

function mount(options: Partial<LaneFlowOptions<Product>> = {}): {
  flow: LaneFlow<Product>
  root: HTMLElement
} {
  const parent = document.createElement('div')
  parent.style.cssText = 'position:relative;width:640px;height:480px'
  document.body.append(parent)
  const root = document.createElement('div')
  parent.append(root)
  const flow = createLaneFlow<Product>(root, {
    items: products(500),
    getKey: (p) => p.id,
    getAspectRatio: (p) => p.ratio,
    lanes: 3,
    gap: 10,
    render: (cell, p) => {
      cell.dataset.key = p.id
    },
    ...options,
  })
  cleanups.push(() => {
    flow.destroy()
    parent.remove()
  })
  return { flow, root }
}

const cell = (root: HTMLElement, key: string): HTMLElement | null =>
  root.querySelector(`[data-key="${key}"]`)

function reducedMotion(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  )
}

describe('impressions', () => {
  it('reports items that stay visible long enough, once each', async () => {
    const seen: Impression<Product>[] = []
    const { root } = mount({ onImpression: (i) => seen.push(i), impressions: { minTime: 200 } })
    await wait(600)
    const keys = seen.map((i) => i.key)
    expect(keys.length).toBeGreaterThan(3)
    expect(new Set(keys).size).toBe(keys.length)
    const view = root.getBoundingClientRect()
    for (const key of keys) {
      const r = cell(root, String(key))?.getBoundingClientRect()
      expect(r).toBeDefined()
      const visible = Math.min(r?.bottom ?? 0, view.bottom) - Math.max(r?.top ?? 0, view.top)
      expect(visible / (r?.height ?? 1)).toBeGreaterThanOrEqual(0.5)
    }
    for (const impression of seen) {
      expect(impression.repeat).toBe(false)
      expect(impression.duration).toBeGreaterThanOrEqual(200)
    }
  })

  it('does not report items that only flash by', async () => {
    const seen: Impression<Product>[] = []
    const { root } = mount({ onImpression: (i) => seen.push(i), impressions: { minTime: 400 } })
    for (let i = 1; i <= 15; i++) {
      root.scrollTop = i * 2000
      await frames(1)
    }
    await wait(600)
    // Only what is visible at the final position was seen long enough.
    const view = root.getBoundingClientRect()
    for (const impression of seen) {
      const r = cell(root, String(impression.key))?.getBoundingClientRect()
      expect(r && r.bottom > view.top && r.top < view.bottom).toBe(true)
    }
  })

  it('marks loop repetitions', async () => {
    const seen: Impression<Product>[] = []
    mount({
      items: products(4),
      loop: true,
      exhausted: true,
      onImpression: (i) => seen.push(i),
      impressions: { minTime: 100 },
    })
    await wait(400)
    expect(seen.some((i) => i.repeat)).toBe(true)
    expect(seen.some((i) => !i.repeat)).toBe(true)
  })

  it('counts nothing while the document is hidden', async () => {
    const seen: Impression<Product>[] = []
    let hidden = true
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
    mount({ onImpression: (i) => seen.push(i), impressions: { minTime: 100 } })
    await wait(400)
    expect(seen).toHaveLength(0)
    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    await wait(400)
    expect(seen.length).toBeGreaterThan(0)
  })
})

describe('scroll to an item', () => {
  it('aligns an item by key to the start of the viewport', async () => {
    const { root, flow } = mount()
    expect(flow.scrollTo({ key: 'sku-123' })).toBe(true)
    await frames()
    expect(
      Math.abs(
        (cell(root, 'sku-123')?.getBoundingClientRect().top ?? 0) -
          root.getBoundingClientRect().top,
      ),
    ).toBeLessThan(2)
  })

  it('supports center, end and nearest alignment and indices', async () => {
    const { root, flow } = mount()
    const view = (): DOMRect => root.getBoundingClientRect()
    flow.scrollTo({ index: 200 }, { align: 'center' })
    await frames()
    let r = cell(root, 'sku-200')?.getBoundingClientRect() as DOMRect
    expect(Math.abs((r.top + r.bottom) / 2 - (view().top + view().bottom) / 2)).toBeLessThan(2)
    flow.scrollTo({ index: 300 }, { align: 'end' })
    await frames()
    r = cell(root, 'sku-300')?.getBoundingClientRect() as DOMRect
    expect(Math.abs(r.bottom - view().bottom)).toBeLessThan(2)
    const before = root.scrollTop
    flow.scrollTo({ index: 300 }, { align: 'nearest' })
    await frames()
    expect(root.scrollTop).toBe(before)
  })

  it('scrolls smoothly, and instantly under reduced motion', async () => {
    const { root, flow } = mount()
    flow.scrollTo({ index: 150 }, { behavior: 'smooth' })
    expect(root.scrollTop).toBe(0)
    await wait(1500)
    expect(
      Math.abs(
        (cell(root, 'sku-150')?.getBoundingClientRect().top ?? 0) -
          root.getBoundingClientRect().top,
      ),
    ).toBeLessThan(2)

    cleanups.pop()?.()
    reducedMotion()
    const second = mount()
    second.flow.scrollTo({ index: 150 }, { behavior: 'smooth' })
    expect(second.root.scrollTop).toBeGreaterThan(0)
  })

  it('reports unknown or unloaded targets and stays put', async () => {
    const { root, flow } = mount({ items: products(1000) })
    root.scrollTop = 700
    await frames()
    expect(flow.scrollTo({ index: 5000 })).toBe(false)
    expect(flow.scrollTo({ index: -1 })).toBe(false)
    expect(flow.scrollTo({ key: 'nope' })).toBe(false)
    expect(root.scrollTop).toBe(700)
  })

  it('pauses drift like user input, and resumes after the idle delay', async () => {
    const { root, flow } = mount({
      loop: true,
      exhausted: true,
      drift: { speed: 300, idle: 400, easing: 1 },
    })
    await wait(200)
    flow.scrollTo({ key: 'sku-40' })
    await frames(1)
    const top = cell(root, 'sku-40')?.getBoundingClientRect().top
    await wait(250)
    expect(cell(root, 'sku-40')?.getBoundingClientRect().top).toBe(top)
    // Polled, because a busy machine may show no frame for a while.
    await vi.waitFor(
      () =>
        expect(
          cell(root, 'sku-40')?.getBoundingClientRect().top ?? Number.NEGATIVE_INFINITY,
        ).toBeLessThan(top as number),
      { timeout: 3000 },
    )
  })

  it('picks the nearest repetition while looping', async () => {
    const { root, flow } = mount({ items: products(30), loop: true, exhausted: true })
    root.scrollTop += 20_000
    await frames()
    const before = root.scrollTop
    flow.scrollTo({ key: 'sku-3' })
    await frames()
    expect(Math.abs(root.scrollTop - before)).toBeLessThan(5000)
  })
})
