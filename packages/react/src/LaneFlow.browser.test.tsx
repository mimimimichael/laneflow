import { act, createRef, type Ref, StrictMode, useState, version } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LaneFlow, type LaneFlowHandle, type LaneFlowProps } from './index.ts'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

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

/** Lets microtasks (the cell store's flush) and a couple of frames run. */
const settle = async (): Promise<void> => {
  await act(async () => {
    await frames(2)
  })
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

function mountRoot(container: HTMLElement): Root {
  const root = createRoot(container)
  cleanups.unshift(() => act(() => root.unmount()))
  return root
}

const base: Omit<LaneFlowProps<Product>, 'children'> = {
  items: products(500),
  getKey: (p) => p.id,
  getAspectRatio: (p) => p.ratio,
  lanes: 4,
  gap: 10,
  overscan: 0,
  style: { height: '100%' },
}

const Tile = ({ product }: { product: Product }) => (
  <span data-testid="tile" data-id={product.id}>
    Product {product.id}
  </span>
)

/** Passes new accessors and callbacks to the flow on every render. */
function Rerendering({ handle, onRender }: { handle: Ref<LaneFlowHandle>; onRender: () => void }) {
  const [tick, setTick] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setTick(tick + 1)}>
        again
      </button>
      <LaneFlow
        {...base}
        ref={handle}
        getKey={(p) => p.id}
        getAspectRatio={(p) => p.ratio}
        onEndReached={() => {}}
      >
        {(p: Product) => {
          onRender()
          return <Tile product={p} />
        }}
      </LaneFlow>
    </>
  )
}

const tiles = (container: HTMLElement): number[] =>
  [...container.querySelectorAll<HTMLElement>('[data-testid="tile"]')].map((el) =>
    Number(el.dataset.id),
  )

const contents = (container: HTMLElement): number =>
  container.querySelectorAll('[data-laneflow-content]').length

describe(`LaneFlow on React ${version}`, () => {
  it('runs against the React major of this project', () => {
    expect(version).toMatch(/^(18|19)\./)
  })

  it('renders children into the visible cells only', async () => {
    const container = host()
    const root = mountRoot(container)
    await act(async () => {
      root.render(<LaneFlow {...base}>{(p: Product) => <Tile product={p} />}</LaneFlow>)
    })
    await settle()
    const ids = tiles(container)
    expect(ids.length).toBeGreaterThan(4)
    expect(ids.length).toBeLessThan(80)
    expect(ids).toContain(0)
    expect(contents(container)).toBe(1)
    // Every tile sits inside a cell the runtime positioned.
    for (const tile of container.querySelectorAll('[data-testid="tile"]')) {
      expect(tile.parentElement?.style.transform).toMatch(/translate/)
    }
  })

  it('passes cell info to children', async () => {
    const container = host()
    const root = mountRoot(container)
    const seen = new Map<number, { lane: number; width: number }>()
    await act(async () => {
      root.render(
        <LaneFlow {...base}>
          {(p: Product, info) => {
            seen.set(p.id, { lane: info.lane, width: info.width })
            return <Tile product={p} />
          }}
        </LaneFlow>,
      )
    })
    await settle()
    const first = seen.get(0)
    expect(first?.lane).toBeGreaterThanOrEqual(0)
    expect(first?.width).toBeGreaterThan(100)
  })

  it('passes getLabel, announce and the rem context of getExtra to the runtime', async () => {
    const container = host()
    const root = mountRoot(container)
    const rems: number[] = []
    await act(async () => {
      root.render(
        <LaneFlow
          {...base}
          getLabel={(p) => `Product ${p.id}`}
          getExtra={(_, __, { rem }) => {
            rems.push(rem)
            return rem
          }}
          announce
        >
          {(p: Product) => <Tile product={p} />}
        </LaneFlow>,
      )
    })
    await settle()
    const first = container.querySelector('[role="article"][aria-posinset="1"]')
    expect(first?.getAttribute('aria-label')).toBe('Product 0')
    expect(container.querySelector('[role="status"]')).not.toBe(null)
    expect(rems.at(-1)).toBeGreaterThan(0)
  })

  it('renders new items after the items prop changes', async () => {
    const container = host()
    const root = mountRoot(container)
    const handle = createRef<LaneFlowHandle>()
    const view = (items: Product[]) => (
      <LaneFlow {...base} ref={handle} items={items} exhausted>
        {(p: Product) => <Tile product={p} />}
      </LaneFlow>
    )
    await act(async () => root.render(view(products(8))))
    await settle()
    expect(tiles(container).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    await act(async () => root.render(view(products(12))))
    await settle()
    expect(tiles(container)).toHaveLength(12)
    expect(container.querySelector('[aria-setsize]')?.getAttribute('aria-setsize')).toBe('12')
  })

  it('keeps one runtime when accessors and callbacks change identity on every render', async () => {
    const container = host()
    const root = mountRoot(container)
    const handle = createRef<LaneFlowHandle>()
    let renders = 0
    await act(async () => root.render(<Rerendering handle={handle} onRender={() => renders++} />))
    await settle()
    const content = container.querySelector('[data-laneflow-content]')
    const cell = container.querySelector('[data-laneflow-slot="0"]')
    for (let i = 0; i < 3; i++) {
      await act(async () => container.querySelector('button')?.click())
    }
    await settle()
    expect(container.querySelector('[data-laneflow-content]')).toBe(content)
    expect(container.querySelector('[data-laneflow-slot="0"]')).toBe(cell)
    expect(renders).toBeGreaterThan(0)
  })

  it('exposes pause, resume, scrollTo and inspect through ref', async () => {
    const container = host()
    const root = mountRoot(container)
    const handle = createRef<LaneFlowHandle>()
    await act(async () =>
      root.render(
        <LaneFlow {...base} ref={handle} drift={{ speed: 40 }}>
          {(p: Product) => <Tile product={p} />}
        </LaneFlow>,
      ),
    )
    await settle()
    const flow = handle.current
    if (!flow) throw new Error('no handle')
    expect(flow.paused).toBe(false)
    act(() => flow.pause())
    expect(flow.paused).toBe(true)
    act(() => flow.resume())
    expect(flow.paused).toBe(false)
    act(() => flow.pause())

    const snapshot = flow.inspect()
    expect(snapshot.laneCount).toBe(4)
    expect(snapshot.root.parentElement).toBe(container)

    let moved = false
    await act(async () => {
      moved = flow.scrollTo({ index: 200 }, { align: 'start' })
      await frames(3)
    })
    expect(moved).toBe(true)
    await settle()
    expect(tiles(container)).toContain(200)
  })

  it('saves the reading position through ref and restores it with initialAnchor', async () => {
    const container = host()
    const root = mountRoot(container)
    const handle = createRef<LaneFlowHandle>()
    const render = (props: Partial<LaneFlowProps<Product>> = {}) =>
      root.render(
        <LaneFlow {...base} ref={handle} {...props}>
          {(p: Product) => <Tile product={p} />}
        </LaneFlow>,
      )
    await act(async () => render())
    await settle()
    await act(async () => {
      handle.current?.scrollTo({ index: 300 })
      await frames(2)
    })
    const anchor = handle.current?.getAnchor()
    expect(anchor).toBeDefined()
    await act(async () => root.render(null))
    await act(async () => render({ initialAnchor: anchor }))
    await settle()
    expect(handle.current?.getAnchor()).toEqual(anchor)
  })

  it('passes an abort signal to onEndReached', async () => {
    const container = host()
    const root = mountRoot(container)
    const signals: AbortSignal[] = []
    const render = (items: Product[]) =>
      root.render(
        <LaneFlow
          {...base}
          items={items}
          onEndReached={({ signal }) => {
            signals.push(signal)
            return new Promise<void>(() => {})
          }}
        >
          {(p: Product) => <Tile product={p} />}
        </LaneFlow>,
      )
    await act(async () => render(products(10)))
    await settle()
    expect(signals.length).toBe(1)
    await act(async () => render(products(10, 100)))
    await settle()
    expect(signals[0]?.aborted).toBe(true)
  })

  it('is not busy without onEndReached, warns about a loop that cannot start, and takes both later', async () => {
    const container = host()
    const root = mountRoot(container)
    const onWarning = vi.fn()
    const onEndReached = vi.fn(() => new Promise<void>(() => {}))
    const render = (props: Partial<LaneFlowProps<Product>> = {}) =>
      act(async () =>
        root.render(
          <LaneFlow {...base} items={products(8)} loop announce onWarning={onWarning} {...props}>
            {(p: Product) => <Tile product={p} />}
          </LaneFlow>,
        ),
      )
    const busy = () => container.querySelector('[role=feed]')?.getAttribute('aria-busy')
    await render()
    await settle()
    expect(busy()).toBe('false')
    expect(container.querySelector('[role=status]')?.textContent).toBe('')
    expect(onWarning.mock.calls.map(([w]) => w.code)).toEqual(['loop-not-exhausted'])
    await render({ onEndReached })
    await settle()
    expect(onEndReached).toHaveBeenCalledTimes(1)
    expect(busy()).toBe('true')
  })

  it('applies rem, and accessors that are added or removed later', async () => {
    const container = host()
    const root = mountRoot(container)
    const render = (props: Partial<LaneFlowProps<Product>> = {}) =>
      act(async () =>
        root.render(
          <LaneFlow {...base} {...props}>
            {(p: Product) => <Tile product={p} />}
          </LaneFlow>,
        ),
      )
    const article = () => container.querySelector('[role=article]') as HTMLElement
    await render()
    await settle()
    const height = article().offsetHeight
    const getExtra: LaneFlowProps<Product>['getExtra'] = (_p, _i, { rem }) => rem
    await render({ rem: 50, getExtra, getLabel: (p) => `Item ${p.id}` })
    await settle()
    expect(article().offsetHeight).toBe(height + 50)
    expect(article().getAttribute('aria-label')).toBe('Item 0')
    await render({ rem: 70, getExtra })
    await settle()
    expect(article().offsetHeight).toBe(height + 70)
    expect(article().hasAttribute('aria-label')).toBe(false)
  })

  it('gives each flow its own server CSS without an id', () => {
    const container = host()
    const flow = (lanes: number) => (
      <div style={{ position: 'relative', height: 300 }}>
        <LaneFlow {...base} lanes={lanes}>
          {(p: Product) => <Tile product={p} />}
        </LaneFlow>
      </div>
    )
    container.innerHTML = renderToString(
      <>
        {flow(4)}
        {flow(2)}
      </>,
    )
    const widths = [...container.querySelectorAll('[role=feed]')].map(
      (feed) => (feed.firstElementChild as HTMLElement).offsetWidth,
    )
    expect(widths[1]).toBeGreaterThan((widths[0] as number) * 1.8)
  })

  it('works in StrictMode: one runtime, one end request, no doubled drift', async () => {
    const container = host()
    const root = mountRoot(container)
    const handle = createRef<LaneFlowHandle>()
    const onEndReached = vi.fn()
    await act(async () =>
      root.render(
        <StrictMode>
          <LaneFlow
            {...base}
            ref={handle}
            items={products(6)}
            onEndReached={onEndReached}
            drift={{ speed: 60, idle: 0 }}
          >
            {(p: Product) => <Tile product={p} />}
          </LaneFlow>
        </StrictMode>,
      ),
    )
    await settle()
    expect(contents(container)).toBe(1)
    expect(onEndReached).toHaveBeenCalledTimes(1)
    // Rendered once per item, not twice.
    expect(tiles(container).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5])

    // Drift moves at the configured speed, not twice that.
    const scroller = handle.current?.inspect().root
    if (!scroller) throw new Error('no root')
    await act(async () => {
      await frames(10)
    })
    const before = scroller.scrollTop
    const started = performance.now()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    })
    const speed = (scroller.scrollTop - before) / ((performance.now() - started) / 1000)
    // Six items barely overflow; only assert drift is not running double.
    expect(speed).toBeLessThan(60 * 1.6)
  })

  it('stops the runtime and leaves no cells behind on unmount', async () => {
    const container = host()
    const root = createRoot(container)
    await act(async () =>
      root.render(<LaneFlow {...base}>{(p: Product) => <Tile product={p} />}</LaneFlow>),
    )
    await settle()
    act(() => root.unmount())
    expect(container.innerHTML).toBe('')
  })

  it('renders on the server and hydrates without errors or layout shift', async () => {
    const container = host()
    const app = (
      <LaneFlow {...base} id="ssr" serverCount={12} label="Products">
        {(p: Product) => <Tile product={p} />}
      </LaneFlow>
    )
    container.innerHTML = renderToString(app)
    expect(tiles(container).sort((a, b) => a - b)).toEqual([...Array(12).keys()])
    const serverRect = (id: number) =>
      container.querySelector(`[data-id="${id}"]`)?.parentElement?.getBoundingClientRect()
    const before = [0, 5, 11].map(serverRect)
    expect(before[0]?.width).toBeGreaterThan(100)

    const errors: unknown[] = []
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args)
    })
    let root: Root | undefined
    await act(async () => {
      root = hydrateRoot(container, app, {
        onRecoverableError: (error) => errors.push(error),
      })
    })
    cleanups.unshift(() => act(() => root?.unmount()))
    await settle()
    consoleError.mockRestore()
    expect(errors.map(String)).toEqual([])

    // The runtime took over: one content element, the server CSS is gone.
    expect(contents(container)).toBe(1)
    expect(container.querySelector('style')).toBeNull()
    const after = [0, 5, 11].map(serverRect)
    for (let i = 0; i < before.length; i++) {
      expect(Math.abs((after[i]?.left ?? 0) - (before[i]?.left ?? 0))).toBeLessThanOrEqual(1)
      expect(Math.abs((after[i]?.top ?? 0) - (before[i]?.top ?? 0))).toBeLessThanOrEqual(1)
      expect(Math.abs((after[i]?.width ?? 0) - (before[i]?.width ?? 0))).toBeLessThanOrEqual(1)
    }
  })
})
