import { afterEach, describe, expect, it } from 'vitest'
import { computeLayout } from '../layout/layout.ts'
import type { LayoutOptions } from '../layout/types.ts'
import { createLaneFlow } from '../runtime/flow.ts'
import { renderToHtml, type ServerOptions } from './server.ts'

interface Product {
  id: string
  ratio: number
}

const products: Product[] = Array.from({ length: 200 }, (_, i) => ({
  id: `sku-${i}`,
  ratio: 0.6 + ((i * 7919) % 97) / 97,
}))

const base: ServerOptions<Product> = {
  getKey: (p) => p.id,
  getAspectRatio: (p) => p.ratio,
  getExtra: () => 48,
  lanes: { 0: 2, 480: 3, 720: 4 },
  gap: 12,
  padding: 8,
  count: 16,
}

const frames = async (count = 2): Promise<void> => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function serve(options: ServerOptions<Product>, width: number, height = 600): HTMLElement {
  const host = document.createElement('div')
  host.style.cssText = `position:relative;width:${width}px;height:${height}px`
  host.innerHTML = renderToHtml(products, options, (p) => `<span>${p.id}</span>`)
  document.body.append(host)
  cleanups.push(() => host.remove())
  return host.querySelector('[data-laneflow]') as HTMLElement
}

/** Rects of server cells relative to the content element. */
function rects(
  root: HTMLElement,
): Map<string, { x: number; y: number; width: number; height: number }> {
  const content = root.querySelector('[data-laneflow-content]') as HTMLElement
  const origin = content.getBoundingClientRect()
  return new Map(
    [...content.querySelectorAll<HTMLElement>('[data-laneflow-slot]')].map((el) => {
      const r = el.getBoundingClientRect()
      return [
        el.dataset.laneflowSlot as string,
        { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height },
      ]
    }),
  )
}

describe('server rendering in a browser without the runtime', () => {
  const cases: Array<[string, Partial<ServerOptions<Product>>, number]> = [
    ['2 lanes', {}, 400],
    ['3 lanes', {}, 600],
    ['4 lanes', {}, 1000],
    ['round-robin lanes for drift', { drift: { lanes: [1, -1] } }, 600],
    ['horizontal lanes', { direction: 'horizontal', lanes: { 0: 1, 300: 2 } }, 900],
  ]
  for (const [name, extra, width] of cases) {
    it(`positions items exactly like the client layout: ${name}`, async () => {
      const options = { ...base, ...extra }
      const root = serve(options, width, 450)
      const vertical = (options.direction ?? 'vertical') === 'vertical'
      const cross = vertical ? root.clientWidth : root.clientHeight
      const layoutOptions: LayoutOptions<Product> = {
        ...options,
        placement: options.drift ? 'round-robin' : 'balanced',
      }
      const expected = computeLayout(products.slice(0, 16), layoutOptions, cross).rects
      const got = rects(root)
      expect(got.size).toBe(16)
      for (const rect of expected) {
        const r = got.get(String(rect.slot))
        expect(r).toBeDefined()
        expect(Math.abs((r?.x ?? 0) - rect.x)).toBeLessThan(0.5)
        expect(Math.abs((r?.y ?? 0) - rect.y)).toBeLessThan(0.5)
        expect(Math.abs((r?.width ?? 0) - rect.width)).toBeLessThan(0.5)
        expect(Math.abs((r?.height ?? 0) - rect.height)).toBeLessThan(0.5)
      }
    })
  }

  it('stays still without the runtime, even with drift configured', async () => {
    const root = serve({ ...base, drift: { speed: 200, lanes: [1, -1] } }, 600)
    const before = rects(root)
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(rects(root)).toEqual(before)
  })
})

describe('hydration', () => {
  for (const width of [400, 600, 1000]) {
    it(`takes over server items without moving them (${width}px)`, async () => {
      const root = serve(base, width)
      const before = rects(root)
      const elements = [...root.querySelectorAll('[data-laneflow-slot]')]
      const rendered: string[] = []
      const hydrated: string[] = []
      const flow = createLaneFlow<Product>(root, {
        ...base,
        items: products,
        overscan: 2000,
        render: (cell, p, info) => {
          if (info.hydrating) {
            // The markup is there already; only behavior is attached.
            expect(cell.textContent).toBe(p.id)
            hydrated.push(p.id)
            return
          }
          rendered.push(p.id)
          cell.innerHTML = `<span>${p.id}</span>`
        },
      })
      cleanups.unshift(() => flow.destroy())
      await frames()
      const after = rects(root)
      for (const [slot, r] of before) {
        const a = after.get(slot)
        expect(a).toBeDefined()
        for (const k of ['x', 'y', 'width', 'height'] as const) {
          expect(Math.abs((a?.[k] ?? 0) - r[k])).toBeLessThan(1 / devicePixelRatio + 1e-6)
        }
      }
      // The server elements were kept and passed to render once, as hydrating.
      for (const el of elements) expect(el.isConnected).toBe(true)
      expect(hydrated.sort()).toEqual(elements.map((el) => el.textContent).sort())
      expect(rendered.filter((id) => Number(id.slice(4)) < 16)).toEqual([])
      // Items beyond the server count are rendered by the runtime.
      expect(rendered.length).toBeGreaterThan(0)
    })
  }

  it('causes no layout shift when the runtime takes over', async () => {
    if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) return
    const root = serve(base, 800)
    await frames()
    let shift = 0
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) shift += (entry as unknown as { value: number }).value
    })
    observer.observe({ type: 'layout-shift' })
    const flow = createLaneFlow<Product>(root, {
      ...base,
      items: products,
      render: (cell, p, info) => {
        if (!info.hydrating) cell.innerHTML = `<span>${p.id}</span>`
      },
    })
    cleanups.unshift(() => flow.destroy())
    await frames(4)
    observer.disconnect()
    expect(shift).toBe(0)
  })

  it('renders a server item again when the client item differs', async () => {
    const root = serve(base, 600)
    const server = root.querySelector('[data-laneflow-slot="3"]')
    const warnings: string[] = []
    const items = products.map((p, i) => (i === 3 ? { ...p, id: 'sku-x' } : p))
    const flow = createLaneFlow<Product>(root, {
      ...base,
      items,
      onWarning: (w) => warnings.push(w.code),
      render: (cell, p, info) => {
        if (!info.hydrating) cell.textContent = p.id
      },
    })
    cleanups.unshift(() => flow.destroy())
    await frames()
    expect(server?.isConnected).toBe(false)
    expect(root.querySelector('[data-laneflow-slot="3"]')?.textContent).toBe('sku-x')
    expect(warnings).toEqual(['hydration-mismatch'])
  })

  it('hydrates with page scrolling', async () => {
    const host = document.createElement('div')
    host.style.width = '600px'
    host.innerHTML = renderToHtml(products, { ...base, scroller: 'window' }, (p) => p.id)
    document.body.append(host)
    cleanups.push(() => host.remove())
    const root = host.querySelector('[data-laneflow]') as HTMLElement
    const before = rects(root)
    expect(root.getBoundingClientRect().height).toBeGreaterThan(500)
    const flow = createLaneFlow<Product>(root, {
      ...base,
      scroller: 'window',
      items: products,
      render: () => {},
    })
    cleanups.unshift(() => flow.destroy())
    await frames()
    const after = rects(root)
    for (const [slot, r] of before) {
      if (!after.has(slot)) continue
      expect(Math.abs((after.get(slot)?.y ?? 0) - r.y)).toBeLessThan(1)
    }
  })
})
