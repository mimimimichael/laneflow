import type { CellInfo, EndReachedContext, Impression, LayoutWarning } from '@laneflow/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  type App,
  createApp,
  createSSRApp,
  defineComponent,
  h,
  KeepAlive,
  nextTick,
  reactive,
  ref,
  version,
} from 'vue'
import { renderToString } from 'vue/server-renderer'
import { LaneFlow, type LaneFlowExposed, type LaneFlowProps } from './index.ts'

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
  await nextTick()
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

const base = (): LaneFlowProps<Product> & Record<string, unknown> => ({
  items: products(500),
  getKey: (p) => p.id,
  getAspectRatio: (p) => p.ratio,
  lanes: 4,
  gap: 10,
  overscan: 0,
  serverCount: 0,
})

/** A tile per item, with its key and cell info in data attributes. */
const tile = ({ item, info }: { item: Product; info: CellInfo }) =>
  h(
    'span',
    { 'data-id': item.id, 'data-lane': info.lane, 'data-width': info.width },
    String(item.id),
  )

function mount(
  props: () => Record<string, unknown>,
  container = host(),
): { app: App; container: HTMLElement; flow: { value: LaneFlowExposed | null } } {
  const flow = ref<LaneFlowExposed | null>(null)
  const app = createApp(
    defineComponent({
      setup: () => () =>
        h(
          LaneFlow as never,
          { ...props(), ref: flow, style: { height: '100%' } },
          { default: tile },
        ),
    }),
  )
  app.mount(container)
  cleanups.unshift(() => app.unmount())
  return { app, container, flow: flow as { value: LaneFlowExposed | null } }
}

const tiles = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>('[data-id]'),
]
const scroller = (container: HTMLElement): HTMLElement =>
  (container.querySelector('[data-laneflow-content]') as HTMLElement).parentElement as HTMLElement

describe(`LaneFlow on Vue ${version}`, () => {
  it('renders the slot into the visible cells only', async () => {
    const { container } = mount(() => base())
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
    const state = reactive({ tick: 0 })
    const ratio = vi.fn((p: Product) => p.ratio)
    const { container } = mount(() => ({
      ...base(),
      tick: state.tick,
      getKey: (p: Product) => p.id,
      getAspectRatio: (p: Product) => (state.tick > 0 ? ratio(p) : p.ratio),
      lanes: { 0: 4 },
      onWarning: () => {},
    }))
    await settle()
    const feed = container.querySelector('[data-laneflow-content]')
    const first = tiles(container)[0]
    for (let i = 1; i <= 3; i++) {
      state.tick = i
      await settle()
    }
    expect(container.querySelector('[data-laneflow-content]')).toBe(feed)
    expect(tiles(container)[0]).toBe(first)
    // New items are measured with the latest accessor.
    const items = reactive({ list: products(500) })
    const next = mount(() => ({
      ...base(),
      items: items.list,
      getAspectRatio: (p: Product) => ratio(p),
    }))
    await settle()
    ratio.mockClear()
    items.list = products(500, 1000)
    await settle()
    expect(next.container.querySelector('[data-laneflow-content]')).not.toBeNull()
    expect(ratio).toHaveBeenCalled()
  })

  it('calls listeners and waits for the promise returned from @end-reached', async () => {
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
    const { container } = mount(() => ({
      ...base(),
      items: products(40),
      getAspectRatio: (p: Product) => (p.id === 0 ? Number.NaN : p.ratio),
      impressions: { minTime: 100 },
      onEndReached,
      onImpression: (impression: Impression<Product>) => seen.push(impression),
      onWarning: (warning: LayoutWarning) => warnings.push(warning),
    }))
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

  it('exposes pause, resume, scrollTo, getAnchor and inspect through a template ref', async () => {
    const { flow, container } = mount(() => ({ ...base(), drift: { speed: 60, idle: 0 } }))
    await settle()
    const handle = flow.value as LaneFlowExposed
    expect(handle.inspect().laneCount).toBe(4)
    handle.pause()
    expect(handle.paused).toBe(true)
    handle.resume()
    expect(handle.paused).toBe(false)
    handle.pause()
    expect(handle.scrollTo({ key: 300 })).toBe(true)
    await settle()
    expect(handle.getAnchor()?.key).toBe(300)
    expect(tiles(container).some((el) => el.dataset.id === '300')).toBe(true)
  })

  it('is not busy without @end-reached, warns about a loop that cannot start, and takes both later', async () => {
    const codes: string[] = []
    const requests: unknown[] = []
    const props = reactive<Record<string, unknown>>({
      ...base(),
      items: products(8),
      loop: true,
      announce: true,
      onWarning: (warning: LayoutWarning) => codes.push(warning.code),
    })
    const { container } = mount(() => ({ ...props }))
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
    const { container } = mount(() => ({ ...props }))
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
    const container = host()
    const flow = (lanes: number) =>
      h('div', { style: 'position:relative;height:300px' }, [
        h(LaneFlow as never, { ...base(), serverCount: 8, lanes }, { default: tile }),
      ])
    container.innerHTML = await renderToString(createSSRApp({ render: () => [flow(4), flow(2)] }))
    const widths = [...container.querySelectorAll('[role=feed]')].map(
      (feed) => (feed.firstElementChild as HTMLElement).offsetWidth,
    )
    expect(widths[1]).toBeGreaterThan((widths[0] as number) * 1.8)
  })

  it('stops the runtime and leaves no cells behind on unmount', async () => {
    const container = host()
    const { app } = mount(() => base(), container)
    await settle()
    expect(tiles(container).length).toBeGreaterThan(0)
    app.unmount()
    cleanups.shift()
    await settle()
    expect(container.innerHTML).toBe('')
  })

  it('comes back from KeepAlive at the reading position without repeating the end request', async () => {
    const onEndReached = vi.fn(() => new Promise(() => {}))
    const state = reactive({ shown: true })
    const flow = ref<LaneFlowExposed | null>(null)
    const items = products(40)
    const container = host()
    const Flow = defineComponent({
      setup: () => () =>
        h(
          LaneFlow as never,
          { ...base(), items, onEndReached, ref: flow, style: { height: '100%' } },
          { default: tile },
        ),
    })
    const app = createApp(
      defineComponent({
        setup: () => () => h(KeepAlive, null, [state.shown ? h(Flow) : h('p', 'elsewhere')]),
      }),
    )
    app.mount(container)
    cleanups.unshift(() => app.unmount())
    await settle()
    const el = scroller(container)
    el.scrollTop = el.scrollHeight
    await settle()
    expect(onEndReached).toHaveBeenCalledTimes(1)
    const anchor = (flow.value as LaneFlowExposed).getAnchor()
    state.shown = false
    await settle()
    expect(tiles(container)).toEqual([])
    state.shown = true
    await settle()
    await settle()
    expect((flow.value as LaneFlowExposed).getAnchor()?.key).toBe(anchor?.key)
    expect(onEndReached).toHaveBeenCalledTimes(1)
  })

  it('renders on the server and hydrates without mismatch or layout shift', async () => {
    const props = {
      ...base(),
      serverCount: 12,
      lanes: { 0: 2, 720: 4 },
      getExtra: () => 40,
      style: { height: '100%' },
    }
    const App = defineComponent({
      setup: () => () => h(LaneFlow as never, props, { default: tile }),
    })
    const html = await renderToString(createSSRApp(App))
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
    const app = createSSRApp(App)
    app.mount(container)
    cleanups.unshift(() => app.unmount())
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
