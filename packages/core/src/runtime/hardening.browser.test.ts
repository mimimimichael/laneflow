import { afterEach, describe, expect, it } from 'vitest'
import type { LayoutWarning } from '../layout/types.ts'
import {
  createLaneFlow,
  type EndReachedContext,
  type LaneFlow,
  type LaneFlowOptions,
} from './flow.ts'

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
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function mount(options: Partial<LaneFlowOptions<Product>> = {}): {
  flow: LaneFlow<Product>
  root: HTMLElement
} {
  const parent = document.createElement('div')
  parent.style.cssText = 'position:relative;width:800px;height:600px'
  document.body.append(parent)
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
  cleanups.push(() => {
    flow.destroy()
    parent.remove()
  })
  return { flow, root }
}

/** Top of an item's cell relative to the viewport of the flow, or NaN if not mounted. */
function topOf(root: HTMLElement, key: number): number {
  const el = root.querySelector(`[data-key="${key}"]`)
  return el ? el.getBoundingClientRect().top - root.getBoundingClientRect().top : Number.NaN
}

const expectNear = (actual: number, expected: number): void => {
  expect(Math.abs(actual - expected)).toBeLessThan(2)
}

describe('replacing items', () => {
  it('keeps the first visible item in place when it is still there', async () => {
    const { flow, root } = mount()
    await frames()
    flow.scrollTo({ key: 240 })
    root.scrollTop += 37
    await frames()
    const key = flow.getAnchor()?.key as number
    const before = topOf(root, key)
    // A filter that keeps every third item, and the first visible one.
    flow.update({ items: products(1000).filter((p) => p.id % 3 === 0 || p.id === key) })
    await frames()
    expectNear(topOf(root, key), before)
  })

  it('starts over when the first visible item is gone', async () => {
    const { flow, root } = mount()
    await frames()
    flow.scrollTo({ key: 241 })
    await frames()
    flow.update({ items: products(1000).filter((p) => p.id % 2 === 0) })
    await frames()
    expect(root.scrollTop).toBe(0)
    expect(flow.getAnchor()?.key).toBe(0)
  })

  it('does not move visible items when an item out of view changes while looping', async () => {
    const items = products(300)
    const { flow, root } = mount({ items, loop: true, exhausted: true })
    await frames()
    root.scrollTop += 5000
    await frames()
    const key = flow.getAnchor()?.key as number
    const before = topOf(root, key)
    const edited = items.map((p) => (p.id === (key + 150) % 300 ? { ...p, ratio: 2 } : p))
    flow.update({ items: edited })
    await frames()
    expectNear(topOf(root, key), before)
  })

  it('handles an emptied list', async () => {
    const { flow, root } = mount()
    await frames()
    root.scrollTop = 3000
    await frames()
    flow.update({ items: [] })
    await frames()
    expect(root.querySelectorAll('[role="article"]').length).toBe(0)
    flow.update({ items: products(20) })
    await frames()
    expect(root.querySelectorAll('[role="article"]').length).toBeGreaterThan(0)
  })
})

describe('stale requests', () => {
  function loader() {
    const calls: Array<{ signal: AbortSignal; resolve: () => void }> = []
    const onEndReached = ({ signal }: EndReachedContext): Promise<void> =>
      new Promise<void>((resolve) => calls.push({ signal, resolve }))
    return { calls, onEndReached }
  }

  it('aborts a pending request when the items are replaced, and asks again for the new list', async () => {
    const { calls, onEndReached } = loader()
    const { flow, root } = mount({ items: products(20), onEndReached })
    await frames()
    expect(calls.length).toBe(1)
    flow.update({ items: products(10, 500) })
    expect(calls[0]?.signal.aborted).toBe(true)
    await frames()
    expect(calls.length).toBe(2)
    // The old request finishing does not end the new one's busy state.
    calls[0]?.resolve()
    await frames()
    expect(root.querySelector('[role="feed"]')?.getAttribute('aria-busy')).toBe('true')
  })

  it('does not abort a request when items are appended', async () => {
    const { calls, onEndReached } = loader()
    const { flow } = mount({ items: products(20), onEndReached })
    await frames()
    flow.update({ items: products(40) })
    expect(calls[0]?.signal.aborted).toBe(false)
  })

  it('aborts on destroy and when the source is exhausted', async () => {
    const first = loader()
    const a = mount({ items: products(20), onEndReached: first.onEndReached })
    await frames()
    a.flow.update({ exhausted: true })
    expect(first.calls[0]?.signal.aborted).toBe(true)
    const second = loader()
    const b = mount({ items: products(20), onEndReached: second.onEndReached })
    await frames()
    b.flow.destroy()
    expect(second.calls[0]?.signal.aborted).toBe(true)
  })
})

describe('reading position', () => {
  it('restores the same item at the same offset in a new flow', async () => {
    const first = mount()
    await frames()
    first.root.scrollTop = 12_345
    await frames()
    const anchor = first.flow.getAnchor()
    expect(anchor).toBeDefined()
    const before = topOf(first.root, anchor?.key as number)
    cleanups.pop()?.()
    const second = mount({ initialAnchor: anchor })
    await frames()
    expect(second.flow.getAnchor()?.key).toBe(anchor?.key)
    expectNear(topOf(second.root, anchor?.key as number), before)
  })

  it('restores a position at the very end of the content', async () => {
    // Few items: the end is close to the anchor, and the items after it are not placed yet.
    const items = products(40)
    const first = mount({ items })
    await frames()
    first.root.scrollTop = first.root.scrollHeight
    await frames()
    // Scroll again: the first jump placed the items, so the true end is further down.
    first.root.scrollTop = first.root.scrollHeight
    await frames()
    const anchor = first.flow.getAnchor()
    const top = first.root.scrollTop
    cleanups.pop()?.()
    const second = mount({ items, initialAnchor: anchor })
    await frames()
    expect(second.flow.getAnchor()?.key).toBe(anchor?.key)
    expectNear(second.root.scrollTop, top)
  })

  it('starts at the first item when the key is not loaded', async () => {
    const { flow, root } = mount({ initialAnchor: { key: 99_999, offset: 0 } })
    await frames()
    expect(root.scrollTop).toBe(0)
    expect(flow.getAnchor()?.key).toBe(0)
  })

  it('restores in a looping flow without placing the repetitions in between', async () => {
    const items = products(200)
    const { flow, root } = mount({ items, loop: true, exhausted: true })
    await frames()
    for (let i = 0; i < 20; i++) {
      root.scrollTop += 20_000
      await frames(1)
    }
    await wait(250)
    const anchor = flow.getAnchor()
    cleanups.pop()?.()
    const started = performance.now()
    const again = mount({ items, loop: true, exhausted: true, initialAnchor: anchor })
    await frames()
    expect(performance.now() - started).toBeLessThan(500)
    expect(again.flow.getAnchor()?.key).toBe(anchor?.key)
    expectNear(again.flow.getAnchor()?.offset as number, anchor?.offset as number)
  })
})

describe('drift holds', () => {
  it('lets drift resume after a parked mouse cursor exceeds maxHold', async () => {
    const { flow, root } = mount({
      drift: { speed: 300, idle: 50, easing: 1, maxHold: 300 },
    })
    await wait(100)
    root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await wait(50)
    const held = flow.inspect().cells[0]?.offset ?? 0
    await wait(150)
    expect(flow.inspect().cells[0]?.offset ?? 0).toBe(held)
    await wait(500)
    expect(flow.inspect().cells[0]?.offset ?? 0).not.toBe(held)
  })

  it('keeps holding while the mouse moves', async () => {
    const { flow, root } = mount({
      drift: { speed: 300, idle: 50, easing: 1, maxHold: 200 },
    })
    await wait(100)
    root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await wait(30)
    const held = flow.inspect().cells[0]?.offset ?? 0
    for (let i = 0; i < 8; i++) {
      root.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', screenX: i }))
      await wait(100)
    }
    expect(flow.inspect().cells[0]?.offset ?? 0).toBe(held)
  })

  it('ignores pointer moves without movement, which browsers send when content moves', async () => {
    const { flow, root } = mount({
      drift: { speed: 300, idle: 50, easing: 1, maxHold: 200 },
    })
    await wait(100)
    root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await wait(30)
    const held = flow.inspect().cells[0]?.offset ?? 0
    for (let i = 0; i < 8; i++) {
      root.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', screenX: 5 }))
      await wait(100)
    }
    expect(flow.inspect().cells[0]?.offset ?? 0).not.toBe(held)
  })
})

describe('work while drift rests', () => {
  it('writes nothing to the DOM while a hover holds drift', async () => {
    const { root } = mount({ drift: { speed: 300, idle: 50, easing: 1, maxHold: 10_000 } })
    await wait(150)
    root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await wait(100)
    const mutations: MutationRecord[] = []
    const observer = new MutationObserver((records) => mutations.push(...records))
    observer.observe(root, { attributes: true, subtree: true, childList: true })
    await wait(400)
    observer.disconnect()
    expect(mutations).toEqual([])
  })

  it('writes nothing during the idle delay after an interaction', async () => {
    const { root } = mount({ drift: { speed: 300, idle: 2000, easing: 1 } })
    await wait(150)
    root.dispatchEvent(new WheelEvent('wheel', { deltaY: 0 }))
    await wait(100)
    const mutations: MutationRecord[] = []
    const observer = new MutationObserver((records) => mutations.push(...records))
    observer.observe(root, { attributes: true, subtree: true, childList: true })
    await wait(500)
    observer.disconnect()
    expect(mutations).toEqual([])
  })
})

describe('looping that cannot start', () => {
  it('warns once when loop is set without exhausted or a loader', async () => {
    const warnings: LayoutWarning[] = []
    const { flow } = mount({ loop: true, onWarning: (w) => warnings.push(w) })
    flow.update({ gap: 12 })
    expect(warnings.map((w) => w.code)).toEqual(['loop-not-exhausted'])
  })

  it('does not warn when a loader can still exhaust the source', () => {
    const warnings: LayoutWarning[] = []
    mount({ loop: true, onEndReached: () => {}, onWarning: (w) => warnings.push(w) })
    mount({ loop: true, exhausted: true, onWarning: (w) => warnings.push(w) })
    expect(warnings).toEqual([])
  })
})
