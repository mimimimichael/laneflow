import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Impression } from '../impressions/impressions.ts'
import type { LayoutWarning } from '../layout/types.ts'
import { createLaneFlow } from '../runtime/flow.ts'
import { createPauseButton } from '../runtime/pause.ts'
import { renderToHtml } from '../server/server.ts'
import { defineLaneFlow, type EndReachedDetail, LaneFlowElement } from './element.ts'

interface Product {
  id: number
  ratio: number
}

const products = (count: number): Product[] =>
  Array.from({ length: count }, (_, id) => ({ id, ratio: 0.6 + ((id * 7919) % 97) / 97 }))

const frames = async (count = 2): Promise<void> => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function host(width = 800, height = 600): HTMLElement {
  const el = document.createElement('div')
  el.style.cssText = `position:relative;width:${width}px;height:${height}px`
  document.body.append(el)
  cleanups.push(() => el.remove())
  return el
}

const render = (cell: HTMLElement, p: Product): void => {
  cell.dataset.key = String(p.id)
  cell.textContent = String(p.id)
}

/** Sets the required properties, so the element starts once connected. */
function configure(el: LaneFlowElement<Product>, count = 1000): LaneFlowElement<Product> {
  el.items = products(count)
  el.getKey = (p) => p.id
  el.getAspectRatio = (p) => p.ratio
  el.render = render
  return el
}

function element(attributes = '', parent = host(), name = 'lane-flow'): LaneFlowElement<Product> {
  parent.insertAdjacentHTML('beforeend', `<${name} ${attributes}></${name}>`)
  return parent.lastElementChild as LaneFlowElement<Product>
}

const cellsOf = (root: HTMLElement): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('[data-key]'),
]
const content = (root: HTMLElement): HTMLElement =>
  root.querySelector('[data-laneflow-content]') as HTMLElement

/** Key and position of each mounted cell, relative to the root. */
function placed(root: HTMLElement): Map<string, number[]> {
  const origin = root.getBoundingClientRect()
  return new Map(
    cellsOf(root).map((el) => {
      const r = el.getBoundingClientRect()
      return [
        el.dataset.key as string,
        [r.left - origin.left, r.top - origin.top, r.width, r.height],
      ]
    }),
  )
}

/** Same cells at the same positions, within the subpixel snapping of each document offset. */
function expectSamePlacement(a: Map<string, number[]>, b: Map<string, number[]>): void {
  expect([...a.keys()].sort()).toEqual([...b.keys()].sort())
  for (const [key, values] of a) {
    const other = b.get(key) as number[]
    values.forEach((value, i) => {
      expect(Math.abs(value - (other[i] as number))).toBeLessThan(0.5)
    })
  }
}

describe('registration', () => {
  it('registers nothing on import, then once per name', () => {
    expect(customElements.get('lane-flow')).toBeUndefined()
    const defined = defineLaneFlow()
    expect(customElements.get('lane-flow')).toBe(defined)
    expect(defineLaneFlow()).toBe(defined)
    expect(document.createElement('lane-flow')).toBeInstanceOf(LaneFlowElement)
    const custom = defineLaneFlow('shop-lanes')
    expect(customElements.get('shop-lanes')).toBe(custom)
    expect(document.createElement('shop-lanes')).toBeInstanceOf(LaneFlowElement)
  })
})

describe('element', () => {
  beforeAll(() => {
    defineLaneFlow()
  })

  it('renders the same cells at the same positions as createLaneFlow', async () => {
    const el = configure(element('lanes="4" gap="10" overscan="0"'))
    const root = document.createElement('div')
    host().append(root)
    const flow = createLaneFlow<Product>(root, {
      items: products(1000),
      getKey: (p) => p.id,
      getAspectRatio: (p) => p.ratio,
      lanes: 4,
      gap: 10,
      overscan: 0,
      render,
    })
    cleanups.unshift(() => flow.destroy())
    await frames()
    expect(el.running).toBe(true)
    expect(cellsOf(el).length).toBeGreaterThan(8)
    expectSamePlacement(placed(el), placed(root))
  })

  it('uses properties set before the element was upgraded', async () => {
    const el = document.createElement('late-lanes') as LaneFlowElement<Product>
    configure(el)
    el.lanes = 3
    host().append(el)
    await frames()
    expect(cellsOf(el)).toEqual([])
    defineLaneFlow('late-lanes')
    await frames()
    expect(el).toBeInstanceOf(LaneFlowElement)
    expect(el.lanes).toBe(3)
    expect(el.inspect().laneCount).toBe(3)
    expect(cellsOf(el).length).toBeGreaterThan(0)
  })

  it('reads scalar options from attributes and applies changes without a restart', async () => {
    const el = configure(
      element('lanes="3" gap="8" padding="4" end-threshold="2" label="Products"'),
    )
    await frames()
    const snapshot = el.inspect()
    expect([snapshot.laneCount, snapshot.gap, snapshot.padding]).toEqual([3, 8, 4])
    expect(el.endThreshold).toBe(2)
    expect(content(el).getAttribute('aria-label')).toBe('Products')
    const feed = content(el)
    el.setAttribute('lanes', '0:1 600:2 1000:5')
    el.setAttribute('gap', '20')
    await frames()
    expect(el.inspect().laneCount).toBe(2)
    expect(el.inspect().gap).toBe(20)
    expect(content(el)).toBe(feed)
    el.setAttribute('direction', 'horizontal')
    el.toggleAttribute('loop', true)
    el.toggleAttribute('exhausted', true)
    await frames()
    expect(el.inspect().direction).toBe('horizontal')
    expect(el.loop).toBe(true)
    expect(content(el)).toBe(feed)
    el.removeAttribute('lanes')
    await frames()
    expect(el.inspect().laneCount).toBe(1)
  })

  it('batches changes into one update and keeps its cells when identities change', async () => {
    const el = configure(element('lanes="4" overscan="0"'))
    await frames()
    const before = cellsOf(el)
    const feed = content(el)
    // New identities and equal objects: nothing to update.
    const ratio = vi.fn((p: Product) => p.ratio)
    el.getKey = (p) => p.id
    el.getAspectRatio = ratio
    el.render = (cell, p) => render(cell, p)
    el.lanes = 4
    el.drift = undefined
    await frames()
    expect(cellsOf(el)).toEqual(before)
    // Several changes in one task reach the runtime as one update: every cell renders once.
    const rendered: number[] = []
    el.render = (cell, p) => {
      rendered.push(p.id)
      render(cell, p)
    }
    el.gap = 20
    el.padding = 10
    el.gap = 30
    await frames()
    expect(el.inspect().gap).toBe(30)
    expect(rendered.length).toBeGreaterThan(0)
    expect(new Set(rendered).size).toBe(rendered.length)
    expect(content(el)).toBe(feed)
    // The latest accessor is called.
    el.items = [...(el.items as Product[])]
    await frames()
    expect(ratio).toHaveBeenCalled()
  })

  it('fires laneflow-end-reached and waits for the promise handed to waitUntil', async () => {
    const el = configure(element('lanes="4"'), 40)
    const details: EndReachedDetail[] = []
    let reject = (_: Error): void => {}
    el.addEventListener('laneflow-end-reached', (event) => {
      details.push(event.detail)
      event.detail.waitUntil(
        new Promise((_, fail) => {
          reject = fail
        }),
      )
    })
    await frames()
    expect(details).toEqual([])
    el.scrollTop = el.scrollHeight
    await frames()
    expect(details).toHaveLength(1)
    expect(details[0]?.signal).toBeInstanceOf(AbortSignal)
    for (let i = 0; i < 4; i++) {
      el.scrollTop = i % 2 ? el.scrollHeight : el.scrollHeight - 50
      await frames()
    }
    expect(details).toHaveLength(1)
    reject(new Error('offline'))
    await wait(0)
    el.scrollTop -= 10
    await frames()
    expect(details).toHaveLength(2)
  })

  it('requests nothing while nobody listens for the end', async () => {
    const el = configure(element('lanes="4"'), 40)
    const listener = vi.fn()
    el.addEventListener('laneflow-end-reached', listener)
    el.removeEventListener('laneflow-end-reached', listener)
    await frames()
    el.scrollTop = el.scrollHeight
    await frames()
    expect(listener).not.toHaveBeenCalled()
    el.addEventListener('laneflow-end-reached', listener)
    await frames()
    el.scrollTop -= 10
    await frames()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('fires laneflow-impression and laneflow-warning; a cancelled warning stays out of the console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    cleanups.push(() => warn.mockRestore())
    const el = configure(element('lanes="4"'))
    el.impressions = { minTime: 100 }
    const seen: Impression<unknown>[] = []
    el.addEventListener('laneflow-impression', (event) => seen.push(event.detail))
    const warnings: LayoutWarning[] = []
    el.addEventListener('laneflow-warning', (event) => {
      warnings.push(event.detail)
      event.preventDefault()
    })
    el.getAspectRatio = (p) => (p.id === 0 ? Number.NaN : p.ratio)
    await wait(400)
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.some((i) => i.key === 0)).toBe(true)
    expect(warnings.map((w) => w.code)).toContain('invalid-aspect-ratio')
    expect(warn).not.toHaveBeenCalled()
    // Without a listener that cancels it, the warning goes to the console.
    const plain = configure(element('lanes="4"'))
    plain.getAspectRatio = () => -1
    await frames()
    expect(warn).toHaveBeenCalled()
  })

  it('acts on the flow through pause, resume, scrollToItem and getAnchor', async () => {
    const el = configure(element('lanes="4"'))
    expect(el.scrollToItem({ key: 1 })).toBe(false)
    el.pause()
    el.drift = { speed: 60, idle: 0 }
    await frames()
    expect(el.paused).toBe(true)
    el.resume()
    expect(el.paused).toBe(false)
    el.pause()
    expect(el.scrollToItem({ key: 500 })).toBe(true)
    await frames()
    expect(el.getAnchor()?.key).toBe(500)
    expect(el.scrollToItem({ key: -1 })).toBe(false)
    // Native scrolling still works.
    el.scrollTo(0, 0)
    await frames()
    expect(el.scrollTop).toBe(0)
  })

  it('counts a pause button made for the element as the flow pause control', async () => {
    const warnings: LayoutWarning[] = []
    const make = (): LaneFlowElement<Product> => {
      const el = configure(element('lanes="3"'))
      el.drift = { speed: 60, idle: 0, easing: 1 }
      el.onWarning = (warning) => warnings.push(warning)
      return el
    }
    const withButton = make()
    const button = createPauseButton(withButton)
    withButton.parentElement?.before(button)
    cleanups.push(() => button.remove())
    const without = make()
    await wait(5600)
    expect(warnings.map((w) => w.code)).toEqual(['no-pause-control'])
    button.click()
    expect(withButton.paused).toBe(true)
    expect(without.paused).toBe(false)
  }, 10_000)

  it('destroys the flow when removed and comes back at the reading position', async () => {
    const parent = host()
    const el = configure(element('lanes="4"', parent))
    await frames()
    el.scrollToItem({ key: 300 })
    await frames()
    const anchor = el.getAnchor()
    expect(anchor?.key).toBe(300)
    el.remove()
    expect(el.running).toBe(false)
    expect(content(el)).toBeNull()
    expect(el.getAnchor()).toEqual(anchor)
    parent.append(el)
    await frames()
    expect(el.running).toBe(true)
    expect(el.getAnchor()?.key).toBe(300)
    // A move within the page keeps the reading position too.
    host().append(el)
    await frames()
    expect(el.getAnchor()?.key).toBe(300)
    expect(Math.abs((el.getAnchor()?.offset ?? 99) - (anchor?.offset ?? 0))).toBeLessThan(2)
  })

  it('renders cells into the light DOM, styled by page CSS', async () => {
    const style = document.createElement('style')
    style.textContent = 'lane-flow [data-key] { color: rgb(1, 2, 3) }'
    document.head.append(style)
    cleanups.push(() => style.remove())
    const el = configure(element('lanes="4"'))
    await frames()
    expect(el.shadowRoot).toBeNull()
    const first = cellsOf(el)[0] as HTMLElement
    expect(first.parentElement?.parentElement).toBe(el)
    expect(getComputedStyle(first).color).toBe('rgb(1, 2, 3)')
    expect(getComputedStyle(el).display).toBe('block')
  })
})

describe('server-rendered element', () => {
  for (const width of [400, 1000]) {
    it(`takes over server cells without moving them (${width}px)`, async () => {
      defineLaneFlow()
      const options = {
        getKey: (p: Product) => p.id,
        getAspectRatio: (p: Product) => p.ratio,
        getExtra: () => 40,
        lanes: { 0: 2, 720: 4 },
        gap: 12,
        count: 12,
      }
      const parent = host(width)
      const items = products(200)
      parent.innerHTML = renderToHtml(items, { ...options, tagName: 'lane-flow' }, (p) =>
        String(p.id),
      )
      const el = parent.querySelector('lane-flow') as LaneFlowElement<Product>
      expect(el).toBeInstanceOf(LaneFlowElement)
      const slots = (): HTMLElement[] => [
        ...el.querySelectorAll<HTMLElement>('[data-laneflow-slot]'),
      ]
      const rects = (): Map<string, DOMRect> =>
        new Map(
          slots()
            .filter((cell) => Number(cell.dataset.laneflowSlot) < 12)
            .map((cell) => [cell.dataset.laneflowSlot as string, cell.getBoundingClientRect()]),
        )
      const before = rects()
      const servers = slots()
      expect(before.size).toBe(12)
      const hydrated: number[] = []
      Object.assign(el, options, {
        items,
        overscan: 2000,
        render: (cell: HTMLElement, p: Product, info: { hydrating: boolean }) => {
          if (info.hydrating) hydrated.push(p.id)
          else cell.textContent = String(p.id)
        },
      })
      await frames()
      expect(el.running).toBe(true)
      const after = rects()
      for (const [slot, r] of before) {
        const a = after.get(slot) as DOMRect
        for (const k of ['x', 'y', 'width', 'height'] as const) {
          expect(Math.abs(a[k] - r[k])).toBeLessThan(1)
        }
      }
      for (const cell of servers) expect(cell.isConnected).toBe(true)
      expect(hydrated.sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i))
    })
  }
})
