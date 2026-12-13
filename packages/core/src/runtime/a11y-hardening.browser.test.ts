import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import type { LayoutWarning } from '../layout/types.ts'
import { createLaneFlow, type LaneFlow, type LaneFlowOptions } from './flow.ts'
import { createPauseButton } from './pause.ts'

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

function mount(
  options: Partial<LaneFlowOptions<Product>> = {},
  setup: (root: HTMLElement, parent: HTMLElement) => void = () => {},
): {
  flow: LaneFlow<Product>
  root: HTMLElement
  before: HTMLButtonElement
  after: HTMLButtonElement
  warnings: LayoutWarning[]
} {
  const parent = document.createElement('div')
  parent.style.cssText = 'position:relative;width:640px;height:480px'
  const before = document.createElement('button')
  before.textContent = 'Before the flow'
  const after = document.createElement('button')
  after.textContent = 'After the flow'
  document.body.append(before, parent, after)
  const root = document.createElement('div')
  parent.append(root)
  setup(root, parent)
  const warnings: LayoutWarning[] = []
  const flow = createLaneFlow<Product>(root, {
    items: products(200),
    getKey: (p) => p.id,
    getAspectRatio: (p) => p.ratio,
    lanes: 3,
    gap: 10,
    label: 'Products',
    onWarning: (warning) => warnings.push(warning),
    render: (cell, p) => {
      cell.textContent = `Product ${p.id + 1}`
    },
    ...options,
  })
  cleanups.push(() => {
    flow.destroy()
    before.remove()
    parent.remove()
    after.remove()
  })
  return { flow, root, before, after, warnings }
}

const feed = (root: HTMLElement): HTMLElement => root.querySelector('[role="feed"]') as HTMLElement
const exposed = (root: HTMLElement): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('[role="article"]:not([aria-hidden="true"])'),
]
const position = (el: Element | null): number => Number(el?.getAttribute('aria-posinset'))
const article = (root: HTMLElement, pos: number): HTMLElement =>
  exposed(root).find((el) => position(el) === pos) as HTMLElement
const codes = (warnings: LayoutWarning[]): string[] => warnings.map((w) => w.code)

describe('accessibility hardening', () => {
  it('warns about drift without a pause control, unless declared or placed before the feed', async () => {
    const drift = { speed: 60, idle: 0, easing: 1 }
    const none = mount({ drift })
    const custom = mount({ drift: { ...drift, pauseControl: 'custom' } })
    const unattended = mount({ drift: { ...drift, pauseControl: 'none' } })
    const late = mount({ drift })
    const lateButton = createPauseButton(late.flow)
    late.after.after(lateButton)
    const early = mount({ drift })
    const earlyButton = createPauseButton(early.flow)
    early.before.before(earlyButton)
    cleanups.push(() => {
      lateButton.remove()
      earlyButton.remove()
    })
    await wait(4500)
    expect(codes(none.warnings)).toEqual([])
    await wait(1200)
    expect(codes(none.warnings)).toEqual(['no-pause-control'])
    expect(codes(custom.warnings)).toEqual([])
    expect(codes(unattended.warnings)).toEqual([])
    expect(codes(late.warnings)).toEqual(['pause-control-after-feed'])
    expect(codes(early.warnings)).toEqual([])
    await wait(300)
    expect(codes(none.warnings)).toEqual(['no-pause-control'])
  }, 10_000)

  it('gives the ready-made pause button a changing label and a 24 px target', () => {
    const { flow } = mount({ drift: { speed: 60 } })
    const button = createPauseButton(flow)
    document.body.append(button)
    cleanups.push(() => button.remove())
    const r = button.getBoundingClientRect()
    expect(r.width).toBeGreaterThanOrEqual(24)
    expect(r.height).toBeGreaterThanOrEqual(24)
    expect(button.hasAttribute('aria-pressed')).toBe(false)
    button.click()
    expect(button.textContent).toBe('Resume motion')
    expect(button.hasAttribute('aria-pressed')).toBe(false)
  })

  it('leaves Page Up and Page Down to editable elements inside items', async () => {
    const { root } = mount({
      render: (cell, p) => {
        cell.innerHTML = `<label>Amount ${p.id + 1} <input type="number"></label>`
      },
    })
    await frames()
    let prevented: boolean | undefined
    const record = (event: KeyboardEvent): void => {
      prevented = event.defaultPrevented
    }
    window.addEventListener('keydown', record)
    cleanups.push(() => window.removeEventListener('keydown', record))
    const input = article(root, 1).querySelector('input') as HTMLInputElement
    input.focus()
    await userEvent.keyboard('{PageDown}')
    expect(document.activeElement).toBe(input)
    expect(prevented).toBe(false)
    article(root, 1).focus()
    await userEvent.keyboard('{PageDown}')
    expect(position(document.activeElement)).toBe(2)
    expect(prevented).toBe(true)
  })

  it('leaves the feed with Ctrl+End and Ctrl+Home', async () => {
    const { root, before, after } = mount()
    await frames()
    article(root, 3).focus()
    await userEvent.keyboard('{Control>}{End}{/Control}')
    expect(document.activeElement).toBe(after)
    article(root, 3).focus()
    await userEvent.keyboard('{Control>}{Home}{/Control}')
    expect(document.activeElement).toBe(before)
  })

  it('passes once through a loop starting at the entry item, forward and backward', async () => {
    const { root, before, after } = mount({ items: products(6), loop: true, exhausted: true })
    await frames()
    before.focus()
    article(root, 4).focus()
    const forward = [position(document.activeElement)]
    for (let i = 0; i < 8 && document.activeElement !== after; i++) {
      await userEvent.keyboard('{Tab}')
      if (document.activeElement !== after) forward.push(position(document.activeElement))
    }
    expect(forward).toEqual([4, 5, 6, 1, 2, 3])
    expect(document.activeElement).toBe(after)

    article(root, 3).focus()
    const backward = [position(document.activeElement)]
    for (let i = 0; i < 8 && document.activeElement !== before; i++) {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      if (document.activeElement !== before) backward.push(position(document.activeElement))
    }
    expect(backward).toEqual([3, 2, 1, 6, 5, 4])
    expect(document.activeElement).toBe(before)
  })

  it('keeps a focused item below a sticky header declared with scroll-padding', async () => {
    const { root } = mount({}, (r) => {
      r.style.scrollPaddingTop = '100px'
    })
    await frames()
    root.scrollTop = 1500
    await frames()
    const top = root.getBoundingClientRect().top
    const under = exposed(root).find((el) => {
      const t = el.getBoundingClientRect().top - top
      return t > 5 && t < 90
    }) as HTMLElement
    expect(under).toBeDefined()
    under.focus()
    await frames()
    expect(under.getBoundingClientRect().top - top).toBeGreaterThanOrEqual(99)
  })

  it('moves focus to the item now in place when the focused item is removed', async () => {
    const { root, flow } = mount()
    await frames()
    article(root, 7).focus()
    flow.update({ items: products(200).filter((p) => p.id !== 6) })
    await frames()
    expect(position(document.activeElement)).toBe(7)
    expect(document.activeElement?.textContent).toBe('Product 8')
    flow.update({ items: [] })
    expect(document.activeElement).toBe(feed(root))
  })

  it('keeps the five items after the last visible one mounted for browse mode', async () => {
    const { root } = mount({ overscan: 0 })
    root.scrollTop = 1000
    await frames()
    const view = root.getBoundingClientRect()
    const cells = [...root.querySelectorAll<HTMLElement>('[data-laneflow-slot]')]
    const slot = (el: HTMLElement): number => Number(el.dataset.laneflowSlot)
    const visible = cells.filter((el) => {
      const r = el.getBoundingClientRect()
      return r.bottom > view.top && r.top < view.bottom
    })
    const last = Math.max(...visible.map(slot))
    const mounted = new Set(cells.map(slot))
    for (let s = last + 1; s <= last + 5; s++) expect(mounted.has(s)).toBe(true)
  })

  it('names articles with getLabel', async () => {
    const { root } = mount({ getLabel: (p) => `Product number ${p.id + 1}` })
    await frames()
    expect(article(root, 2).getAttribute('aria-label')).toBe('Product number 2')
  })

  it('announces loading, loaded items, the end and failures when asked to', async () => {
    let fail = false
    const { root, flow } = mount({
      items: products(6),
      announce: true,
      onEndReached: () => (fail ? Promise.reject(new Error('offline')) : new Promise(() => {})),
    })
    await frames()
    const status = root.querySelector('[role="status"]') as HTMLElement
    expect(status.textContent).toBe('Loading more items')
    flow.update({ items: products(26) })
    expect(status.textContent).toBe('20 items loaded')
    flow.update({ items: products(30), exhausted: true })
    expect(status.textContent).toBe('4 items loaded. End of list')

    fail = true
    const second = mount({
      items: products(6),
      announce: { failed: 'Nope' },
      onEndReached: () => Promise.reject(new Error('offline')),
    })
    await frames()
    await wait(10)
    expect(second.root.querySelector('[role="status"]')?.textContent).toBe('Nope')
    expect(mount().root.querySelector('[role="status"]')).toBe(null)
  })

  it('fits a 320 px wide viewport without horizontal scrolling (400 % zoom)', async () => {
    const { root } = mount({}, (_, parent) => {
      parent.style.width = '320px'
    })
    await frames()
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    const right = root.getBoundingClientRect().right
    for (const el of exposed(root))
      expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(right + 0.5)
  })

  it('grows rem extras with the root font size and keeps the first visible item', async () => {
    const html = document.documentElement
    const original = html.style.fontSize
    cleanups.push(() => {
      html.style.fontSize = original
    })
    html.style.fontSize = '16px'
    const { root, flow } = mount({ getExtra: (_, __, { rem }) => 2 * rem })
    root.scrollTop = 800
    await frames()
    const anchor = flow.getAnchor()
    const height = (): number => flow.inspect().cells[0]?.rect.height ?? 0
    const ratioHeight = (): number => {
      const cell = flow.inspect().cells[0]
      return cell ? cell.rect.width / (products(200)[cell.rect.index] as Product).ratio : 0
    }
    expect(height() - ratioHeight()).toBeCloseTo(32, 0)
    html.style.fontSize = '32px'
    await frames(4)
    expect(height() - ratioHeight()).toBeCloseTo(64, 0)
    expect(flow.getAnchor()?.key).toBe(anchor?.key)
  })
})
