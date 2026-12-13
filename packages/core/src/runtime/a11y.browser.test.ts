import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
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

function mount(options: Partial<LaneFlowOptions<Product>> = {}): {
  flow: LaneFlow<Product>
  root: HTMLElement
  after: HTMLButtonElement
} {
  const parent = document.createElement('div')
  parent.style.cssText = 'position:relative;width:640px;height:480px'
  const after = document.createElement('button')
  after.textContent = 'After the flow'
  document.body.append(parent, after)
  const root = document.createElement('div')
  parent.append(root)
  const flow = createLaneFlow<Product>(root, {
    items: products(200),
    getKey: (p) => p.id,
    getAspectRatio: (p) => p.ratio,
    lanes: 3,
    gap: 10,
    label: 'Products',
    render: (cell, p) => {
      cell.textContent = `Product ${p.id + 1}`
    },
    ...options,
  })
  cleanups.push(() => {
    flow.destroy()
    parent.remove()
    after.remove()
  })
  return { flow, root, after }
}

const feed = (root: HTMLElement): HTMLElement => root.querySelector('[role="feed"]') as HTMLElement
const articles = (root: HTMLElement): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('[role="article"]'),
]
const position = (el: Element | null): number => Number(el?.getAttribute('aria-posinset'))

function inView(root: HTMLElement, el: Element): boolean {
  const view = root.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  return r.top >= view.top - 1 && r.bottom <= view.bottom + 1
}

describe('accessibility', () => {
  it('exposes a labelled feed of articles with positions', async () => {
    const { root } = mount()
    await frames()
    expect(feed(root).getAttribute('aria-label')).toBe('Products')
    const first = articles(root)[0] as HTMLElement
    expect(first.getAttribute('aria-posinset')).toBe('1')
    expect(first.getAttribute('aria-setsize')).toBe('-1')
    expect(first.tabIndex).toBe(0)
  })

  it('tabs through items in item order, bringing each into view', async () => {
    const { root } = mount()
    await frames()
    ;(articles(root)[0] as HTMLElement).focus()
    const seen: number[] = [position(document.activeElement)]
    for (let i = 0; i < 40; i++) {
      await userEvent.keyboard('{Tab}')
      seen.push(position(document.activeElement))
      expect(inView(root, document.activeElement as Element)).toBe(true)
    }
    expect(seen).toEqual(Array.from({ length: 41 }, (_, i) => i + 1))
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(position(document.activeElement)).toBe(40)
  })

  it('tabs through focusable content inside items, then on to the next item', async () => {
    const { root } = mount({
      render: (cell, p) => {
        cell.innerHTML = `<a href="#p${p.id}">Product ${p.id + 1}</a> <button>Add</button>`
      },
    })
    await frames()
    ;(articles(root)[0] as HTMLElement).focus()
    const stops: string[] = []
    for (let i = 0; i < 6; i++) {
      await userEvent.keyboard('{Tab}')
      const active = document.activeElement as HTMLElement
      stops.push(
        active.getAttribute('role') === 'article'
          ? `item ${position(active)}`
          : (active.textContent ?? ''),
      )
    }
    expect(stops).toEqual(['Product 1', 'Add', 'item 2', 'Product 2', 'Add', 'item 3'])
  })

  it('moves between items with Page Down and Page Up', async () => {
    const { root } = mount()
    await frames()
    ;(articles(root)[0] as HTMLElement).focus()
    for (let i = 0; i < 30; i++) await userEvent.keyboard('{PageDown}')
    expect(position(document.activeElement)).toBe(31)
    expect(inView(root, document.activeElement as Element)).toBe(true)
    await userEvent.keyboard('{PageUp}')
    expect(position(document.activeElement)).toBe(30)
  })

  it('lets focus leave the flow after the last item', async () => {
    const { root, after } = mount({ items: products(4), exhausted: true })
    await frames()
    const last = articles(root).find((el) => position(el) === 4) as HTMLElement
    last.focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(after)
  })

  it('does not trap focus in a looping flow', async () => {
    const { root, after } = mount({ items: products(6), loop: true, exhausted: true })
    await frames()
    ;(articles(root).find((el) => el.getAttribute('aria-hidden') !== 'true') as HTMLElement).focus()
    let left = false
    for (let i = 0; i < 12 && !left; i++) {
      await userEvent.keyboard('{Tab}')
      left = document.activeElement === after
    }
    expect(left).toBe(true)
  })

  it('keeps document order equal to item order, also with drifting lanes', async () => {
    for (const drift of [undefined, { speed: 60, lanes: [1, -1] }]) {
      const { root } = mount({ drift, items: products(60) })
      await wait(200)
      const order = articles(root).map(position)
      expect(order).toEqual([...order].sort((a, b) => a - b))
      cleanups.pop()?.()
    }
  })

  it('exposes every item only once and hides loop repetitions', async () => {
    const { root } = mount({ items: products(5), loop: true, exhausted: true, lanes: 5 })
    await frames()
    const all = articles(root)
    const visible = all.filter((el) => el.getAttribute('aria-hidden') !== 'true')
    expect(all.length).toBeGreaterThan(visible.length)
    expect(visible.map(position).sort()).toEqual([1, 2, 3, 4, 5])
    for (const el of all.filter((el) => el.getAttribute('aria-hidden') === 'true')) {
      expect(el.inert).toBe(false)
      expect(el.tabIndex).toBe(-1)
    }
    expect(all[0]?.getAttribute('aria-setsize')).toBe('5')
  })

  it('lets a pointer use links in repetitions, but keeps them out of the tab order', async () => {
    const clicks: string[] = []
    const { root, after } = mount({
      items: products(5),
      loop: true,
      exhausted: true,
      lanes: 5,
      render: (cell, p, info) => {
        cell.innerHTML = `<a href="#p${p.id}">Product ${p.id + 1}</a>`
        ;(cell.firstChild as HTMLElement).onclick = (event) => {
          event.preventDefault()
          clicks.push(`${p.id}@${info.slot}`)
        }
      },
    })
    await frames()
    const hidden = articles(root).filter((el) => el.getAttribute('aria-hidden') === 'true')
    expect(hidden.length).toBeGreaterThan(0)
    const copy = hidden[0] as HTMLElement
    const link = copy.querySelector('a') as HTMLAnchorElement
    expect(link.tabIndex).toBe(-1)
    // Every tabbable element in the flow is in an exposed cell.
    for (const el of root.querySelectorAll<HTMLElement>('a, [tabindex="0"]')) {
      if (el.tabIndex >= 0) expect(el.closest('[aria-hidden="true"]')).toBeNull()
    }
    await userEvent.click(link)
    const slot = Number(copy.dataset.laneflowSlot)
    expect(clicks).toEqual([`${((slot % 5) + 5) % 5}@${slot}`])
    await frames()
    // Focus moved into the copy, so it is exposed now and focus is never in hidden content.
    expect(document.activeElement).toBe(link)
    expect(copy.getAttribute('aria-hidden')).toBeNull()
    expect(link.hasAttribute('tabindex')).toBe(false)
    const exposed = articles(root).filter((el) => el.getAttribute('aria-hidden') !== 'true')
    expect(exposed.map(position).sort()).toEqual([1, 2, 3, 4, 5])
    // Leave the cursor below the flow, where it cannot hover flows in later tests.
    await userEvent.hover(after)
  })

  it('marks the feed busy while more items load', async () => {
    let finish = (): void => {}
    const { root, flow } = mount({
      items: products(6),
      onEndReached: () => new Promise<void>((resolve) => (finish = resolve)),
    })
    await frames()
    expect(feed(root).getAttribute('aria-busy')).toBe('true')
    flow.update({ items: products(40) })
    finish()
    await frames()
    expect(feed(root).getAttribute('aria-busy')).toBe('false')
  })

  it('marks an empty feed busy until its first items arrive', async () => {
    let finish = (): void => {}
    const { root, flow } = mount({
      items: [],
      onEndReached: () => new Promise<void>((resolve) => (finish = resolve)),
    })
    expect(feed(root).getAttribute('aria-busy')).toBe('true')
    await frames()
    // Settling before the new items arrive keeps the empty feed busy.
    finish()
    await frames()
    expect(feed(root).getAttribute('aria-busy')).toBe('true')
    flow.update({ items: products(6), exhausted: true })
    await frames()
    expect(feed(root).getAttribute('aria-busy')).toBe('false')
  })

  it('pauses drift for good with the ready-made pause button', async () => {
    const { root, flow } = mount({ drift: { speed: 300, idle: 100, easing: 1 } })
    const button = createPauseButton(flow)
    document.body.append(button)
    cleanups.push(() => button.remove())
    expect(button.textContent).toBe('Pause motion')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    button.click()
    expect(flow.paused).toBe(true)
    expect(button.textContent).toBe('Resume motion')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    await frames()
    const top = articles(root)[0]?.getBoundingClientRect().top
    await wait(400)
    expect(articles(root)[0]?.getBoundingClientRect().top).toBe(top)
    button.click()
    expect(flow.paused).toBe(false)
  })
})
