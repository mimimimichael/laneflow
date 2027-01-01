import type { EndReachedContext, Impression, LayoutWarning } from '@laneflow/core'
import { hydrate, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { commands } from 'vitest/browser'
import type { LaneFlowHandle } from '../src/types.ts'
import Host from './Host.svelte'
import { reactive } from './reactive.svelte.ts'
import SsrFixture from './SsrFixture.svelte'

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
const settle = async (): Promise<void> => {
  await frames(2)
  await new Promise((resolve) => setTimeout(resolve, 0))
}

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function host(): HTMLElement {
  const el = document.createElement('div')
  el.style.cssText = 'position:relative;width:800px;height:600px'
  document.body.append(el)
  cleanups.push(() => el.remove())
  return el
}

const base = (): Record<string, unknown> => ({
  items: products(500),
  getKey: (p: Product) => p.id,
  getAspectRatio: (p: Product) => p.ratio,
  lanes: 4,
  gap: 10,
  overscan: 0,
  serverCount: 0,
})

function mountFlow(
  initial: Record<string, unknown> = base(),
  container = host(),
): {
  props: Record<string, unknown>
  container: HTMLElement
  handle: () => LaneFlowHandle
} {
  const props = reactive(initial)
  let handle: LaneFlowHandle | undefined
  const instance = mount(Host, {
    target: container,
    props: {
      flowProps: props,
      onhandle: (next: LaneFlowHandle | undefined) => {
        handle = next
      },
    },
  })
  cleanups.unshift(() => {
    void unmount(instance)
  })
  return { props, container, handle: () => handle as LaneFlowHandle }
}

const tiles = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>('[data-id]'),
]
const scroller = (container: HTMLElement): HTMLElement =>
  (container.querySelector('[data-laneflow-content]') as HTMLElement).parentElement as HTMLElement

describe('LaneFlow on Svelte 5', () => {
  it('renders the snippet into the visible cells only', async () => {
    const { container } = mountFlow()
    await settle()
    const shown = tiles(container)
    expect(shown.length).toBeGreaterThan(4)
    expect(shown.length).toBeLessThan(80)
    for (const el of shown) {
      expect(el.parentElement?.dataset.laneflowSlot).toBeDefined()
      expect(Number(el.dataset.width)).toBeGreaterThan(100)
      expect(Number(el.dataset.lane)).toBeGreaterThanOrEqual(0)
    }
  })

  it('keeps one runtime when accessors and listeners change identity on every render', async () => {
    const props = reactive({
      ...base(),
      tick: 0,
      getKey: (p: Product) => p.id,
      getAspectRatio: (p: Product) => p.ratio,
      lanes: { 0: 4 },
      onWarning: () => {},
    })
    const ratio = vi.fn((p: Product) => p.ratio)
    const container = host()
    let handle: LaneFlowHandle | undefined
    const instance = mount(Host, {
      target: container,
      props: {
        flowProps: props,
        onhandle: (next: LaneFlowHandle | undefined) => {
          handle = next
        },
      },
    })
    cleanups.unshift(() => {
      void unmount(instance)
    })
    await settle()
    const feed = container.querySelector('[data-laneflow-content]')
    const first = tiles(container)[0]
    for (let i = 1; i <= 3; i++) {
      props.tick = i
      props.getKey = (p: Product) => p.id
      props.getAspectRatio = (p: Product) => (props.tick > 0 ? ratio(p) : p.ratio)
      props.lanes = { 0: 4 }
      props.onWarning = () => {}
      await settle()
    }
    expect(handle).toBeDefined()
    expect(container.querySelector('[data-laneflow-content]')).toBe(feed)
    expect(tiles(container)[0]).toBe(first)
    // New items are measured with the latest accessor.
    ratio.mockClear()
    props.items = products(500, 1000)
    props.getAspectRatio = (p: Product) => ratio(p)
    await settle()
    expect(ratio).toHaveBeenCalled()
  })

  it('calls callbacks and waits for the promise returned from onEndReached', async () => {
    const contexts: EndReachedContext[] = []
    let reject = (_: Error): void => {}
    const onEndReached = (context: EndReachedContext) => {
      contexts.push(context)
      return new Promise((_, fail) => {
        reject = fail
      })
    }
    const seen: Impression<Product>[] = []
    const warnings: LayoutWarning[] = []
    const props = reactive({
      ...base(),
      items: products(40),
      getAspectRatio: (p: Product) => (p.id === 0 ? Number.NaN : p.ratio),
      impressions: { minTime: 100 },
      onEndReached,
      onImpression: (impression: Impression<Product>) => seen.push(impression),
      onWarning: (warning: LayoutWarning) => warnings.push(warning),
    })
    const container = host()
    const instance = mount(Host, { target: container, props: { flowProps: props } })
    cleanups.unshift(() => {
      void unmount(instance)
    })
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(seen.length).toBeGreaterThan(0)
    expect(warnings.map((w) => w.code)).toContain('invalid-aspect-ratio')
    const el = scroller(container)
    el.scrollTop = el.scrollHeight
    await settle()
    expect(contexts).toHaveLength(1)
    expect(contexts[0]?.signal).toBeInstanceOf(AbortSignal)
    for (let i = 0; i < 4; i++) {
      el.scrollTop = i % 2 ? el.scrollHeight : el.scrollHeight - 50
      await settle()
    }
    expect(contexts).toHaveLength(1)
    reject(new Error('offline'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    el.scrollTop -= 10
    await settle()
    expect(contexts).toHaveLength(2)
  })

  it('exposes pause, resume, paused, scrollTo, getAnchor and inspect through bind:this', async () => {
    const { handle, container } = mountFlow({ ...base(), drift: { speed: 60, idle: 0 } })
    await settle()
    const flow = handle()
    expect(flow).toBeDefined()
    expect(flow.inspect().laneCount).toBe(4)
    flow.pause()
    expect(flow.paused).toBe(true)
    flow.resume()
    expect(flow.paused).toBe(false)
    flow.pause()
    expect(flow.scrollTo({ key: 300 })).toBe(true)
    await settle()
    expect(flow.getAnchor()?.key).toBe(300)
    expect(tiles(container).some((el) => el.dataset.id === '300')).toBe(true)
  })

  it('is not busy without onEndReached, warns about a loop that cannot start, and takes both later', async () => {
    const codes: string[] = []
    const requests: unknown[] = []
    const props = reactive<Record<string, unknown>>({
      ...base(),
      items: products(8),
      loop: true,
      announce: true,
      onWarning: (warning: LayoutWarning) => codes.push(warning.code),
    })
    const container = host()
    const instance = mount(Host, { target: container, props: { flowProps: props } })
    cleanups.unshift(() => {
      void unmount(instance)
    })
    const busy = () => container.querySelector('[role=feed]')?.getAttribute('aria-busy')
    await settle()
    expect(busy()).toBe('false')
    expect(container.querySelector('[role=status]')?.textContent).toBe('')
    expect(codes).toEqual(['loop-not-exhausted'])
    props.onEndReached = (context: EndReachedContext) => {
      requests.push(context)
      return new Promise<void>(() => {})
    }
    await settle()
    expect(requests.length).toBe(1)
    expect(busy()).toBe('true')
  })

  it('applies rem, and accessors that are added or removed later', async () => {
    const props = reactive<Record<string, unknown>>(base())
    const container = host()
    const instance = mount(Host, { target: container, props: { flowProps: props } })
    cleanups.unshift(() => {
      void unmount(instance)
    })
    const article = () => container.querySelector('[role=article]') as HTMLElement
    await settle()
    const height = article().offsetHeight
    props.rem = 50
    props.getExtra = (_p: Product, _i: number, { rem }: { rem: number }) => rem
    props.getLabel = (p: Product) => `Item ${p.id}`
    await settle()
    expect(article().offsetHeight).toBe(height + 50)
    expect(article().getAttribute('aria-label')).toBe('Item 0')
    props.rem = 70
    props.getLabel = undefined
    await settle()
    expect(article().offsetHeight).toBe(height + 70)
    expect(article().hasAttribute('aria-label')).toBe(false)
  })

  it('gives each flow its own server CSS without an id', async () => {
    const html = await (
      commands as unknown as {
        ssrRender(component: string, props: Record<string, unknown>): Promise<string>
      }
    ).ssrRender('/packages/svelte/test/TwoFlows.svelte', { products: products(40) })
    const container = host()
    container.innerHTML = html
    const widths = [...container.querySelectorAll('[role=feed]')].map(
      (feed) => (feed.firstElementChild as HTMLElement).offsetWidth,
    )
    expect(widths).toHaveLength(2)
    expect(widths[1]).toBeGreaterThan((widths[0] as number) * 1.8)
  })

  it('stops the runtime and leaves no cells behind on unmount', async () => {
    const container = host()
    const { props: _props } = mountFlow(base(), container)
    await settle()
    expect(tiles(container).length).toBeGreaterThan(0)
    for (const cleanup of cleanups.splice(0)) cleanup()
    await settle()
    expect(container.innerHTML).toBe('')
  })

  it('renders on the server and hydrates without mismatch or layout shift', async () => {
    const props = {
      products: products(40),
      lanes: { 0: 2, 720: 4 },
      gap: 10,
      serverCount: 12,
      extra: 40,
      label: 'Products',
    }
    const html = await (
      commands as unknown as {
        ssrRender(component: string, props: Record<string, unknown>): Promise<string>
      }
    ).ssrRender('/packages/svelte/test/SsrFixture.svelte', props)
    expect(html).toContain('data-laneflow-slot="11"')
    expect(html).not.toContain('data-laneflow-slot="12"')
    const container = host()
    container.innerHTML = html
    const rects = (): Map<string, DOMRect> =>
      new Map(
        [...container.querySelectorAll<HTMLElement>('[data-id]')]
          .filter((el) => Number(el.dataset.id) < 12)
          .map((el) => [
            el.dataset.id as string,
            el.parentElement?.getBoundingClientRect() as DOMRect,
          ]),
      )
    const before = rects()
    expect(before.size).toBe(12)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    cleanups.push(() => {
      warn.mockRestore()
      error.mockRestore()
    })
    const instance = hydrate(SsrFixture, { target: container, props })
    cleanups.unshift(() => {
      void unmount(instance)
    })
    await settle()
    const messages = [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]))
    expect(messages.filter((m) => /hydration|mismatch/i.test(m))).toEqual([])
    const after = rects()
    for (const [id, r] of before) {
      const a = after.get(id) as DOMRect
      expect(a).toBeDefined()
      for (const k of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(a[k] - r[k])).toBeLessThan(1)
      }
    }
    // The server markup is gone; the runtime renders every cell now.
    expect(container.querySelector('style')).toBeNull()
  })
})
