import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLaneFlow, type LaneFlow, type LaneFlowOptions } from './flow.ts'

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
    items: products(120),
    getKey: (p) => p.id,
    getAspectRatio: (p) => p.ratio,
    lanes: 3,
    gap: 10,
    overscan: 0,
    loop: true,
    exhausted: true,
    render: (cell, p, info) => {
      cell.dataset.key = String(p.id)
      cell.dataset.slot = String(info.slot)
      cell.dataset.lane = String(info.lane)
    },
    ...options,
  })
  cleanups.push(() => {
    flow.destroy()
    parent.remove()
  })
  return { flow, root }
}

/** Top edge of each mounted cell by slot. */
const tops = (root: HTMLElement): Map<string, { top: number; lane: number }> =>
  new Map(
    [...root.querySelectorAll<HTMLElement>('[data-slot]')].map((el) => [
      el.dataset.slot as string,
      { top: el.getBoundingClientRect().top, lane: Number(el.dataset.lane) },
    ]),
  )

/** Average movement per lane between two snapshots. */
function movement(before: ReturnType<typeof tops>, after: ReturnType<typeof tops>): number[] {
  const sums = [0, 0, 0]
  const counts = [0, 0, 0]
  for (const [slot, { top, lane }] of after) {
    const prev = before.get(slot)
    if (!prev) continue
    sums[lane] = (sums[lane] as number) + top - prev.top
    counts[lane] = (counts[lane] as number) + 1
  }
  return sums.map((sum, lane) => sum / Math.max(counts[lane] as number, 1))
}

/** True if the mounted cells of every lane cover the viewport without holes (gaps allowed). */
function covered(root: HTMLElement, lanes: number, gap: number): boolean {
  const view = root.getBoundingClientRect()
  for (let lane = 0; lane < lanes; lane++) {
    const spans = [...root.querySelectorAll<HTMLElement>(`[data-lane="${lane}"]`)]
      .map((el) => el.getBoundingClientRect())
      // Read-ahead cells for screen readers may sit apart from the view.
      .filter((r) => r.bottom > view.top && r.top < view.bottom)
      .sort((a, b) => a.top - b.top)
    let reach = view.top
    for (const r of spans) {
      if (r.top > reach + gap + 1) return false
      reach = Math.max(reach, r.bottom)
    }
    if (reach + gap + 1 < view.bottom) return false
  }
  return true
}

describe('drift', () => {
  it('moves opposite lanes in opposite directions at their own speeds', async () => {
    const { root } = mount({ drift: { speed: 120, lanes: [1, -1, 1], easing: 1 } })
    await frames(3)
    const before = tops(root)
    await wait(500)
    const [a, b, c] = movement(before, tops(root)) as [number, number, number]
    // About 60px in 500ms; frame timing on shared CI machines varies.
    expect(a).toBeLessThan(-30)
    expect(b).toBeGreaterThan(30)
    expect(c).toBeCloseTo(a, 0)
    expect(Math.abs(a + b)).toBeLessThan(Math.abs(a) * 0.2)
  })

  it('stops within one frame when touched and keeps the content in place', async () => {
    const { root } = mount({ drift: { speed: 300, easing: 1 } })
    await wait(200)
    root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
    await frames(1)
    const before = tops(root)
    await wait(300)
    expect(movement(before, tops(root))).toEqual([0, 0, 0])
  })

  it('resumes smoothly after the idle delay', async () => {
    const { root } = mount({ drift: { speed: 300, idle: 300, easing: 200 } })
    await wait(100)
    root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
    dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch' }))
    await frames(1)
    let before = tops(root)
    await wait(200)
    expect(movement(before, tops(root))[0]).toBe(0)
    await wait(400)
    before = tops(root)
    await wait(200)
    expect(movement(before, tops(root))[0]).toBeLessThan(-20)
  })

  it('pauses while a mouse hovers and while focus is inside', async () => {
    const { root } = mount({
      drift: { speed: 300, idle: 100, easing: 1 },
      render: (cell, p, info) => {
        cell.dataset.slot = String(info.slot)
        cell.dataset.lane = String(info.lane)
        cell.innerHTML = `<a href="#${p.id}">${p.id}</a>`
      },
    })
    await wait(100)
    root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await frames(1)
    let before = tops(root)
    await wait(300)
    expect(movement(before, tops(root))[0]).toBe(0)
    root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
    root.querySelector('a')?.focus()
    await frames(1)
    before = tops(root)
    await wait(300)
    expect(movement(before, tops(root))[0]).toBe(0)
  })

  it('stays paused by the app past the idle delay until resumed', async () => {
    const { root, flow } = mount({ drift: { speed: 300, idle: 100, easing: 1 } })
    await wait(100)
    flow.pause()
    expect(flow.paused).toBe(true)
    await frames(1)
    const before = tops(root)
    await wait(400)
    expect(movement(before, tops(root))[0]).toBe(0)
    flow.resume()
    await wait(200)
    expect(movement(before, tops(root))[0]).toBeLessThan(0)
  })

  it('stays off under reduced motion unless the app opts in', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('reduce'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    )
    const still = mount({ drift: { speed: 300, easing: 1 } }).root
    const moving = mount({ drift: { speed: 300, easing: 1, reducedMotion: 'ignore' } }).root
    await frames(2)
    const a = tops(still)
    const b = tops(moving)
    await wait(300)
    expect(movement(a, tops(still))[0]).toBe(0)
    expect(movement(b, tops(moving))[0]).toBeLessThan(0)
  })

  it('loops lanes drifting backward seamlessly', async () => {
    const { root } = mount({
      items: products(30),
      drift: { speed: 2500, lanes: [-1, 1, -1], easing: 1 },
    })
    for (let i = 0; i < 20; i++) {
      await wait(50)
      expect(covered(root, 3, 10)).toBe(true)
    }
  })

  it('keeps placement bounded while all lanes drift far in the same direction', async () => {
    const { root, flow } = mount({ drift: { speed: 2_000_000, easing: 1 } })
    await wait(600)
    flow.pause()
    await frames(2)
    expect(covered(root, 3, 10)).toBe(true)
    const placed = flow.layout.placedSlots
    expect(placed).toBeDefined()
    expect((placed?.last ?? 0) - (placed?.first ?? 0)).toBeLessThan(20_000)
  })

  it('asks for more items when drift reaches the end', async () => {
    const onEndReached = vi.fn()
    mount({
      items: products(30),
      loop: false,
      exhausted: false,
      onEndReached,
      drift: { speed: 3000, easing: 1 },
    })
    await wait(800)
    expect(onEndReached).toHaveBeenCalledTimes(1)
  })

  it('stops at the end of a list that does not loop', async () => {
    const { root } = mount({ items: products(30), loop: false, drift: { speed: 5000, easing: 1 } })
    await wait(600)
    const before = tops(root)
    await wait(200)
    expect(movement(before, tops(root))).toEqual([0, 0, 0])
    const view = root.getBoundingClientRect()
    const bottom = Math.max(
      ...[...root.querySelectorAll('[data-slot]')].map((el) => el.getBoundingClientRect().bottom),
    )
    expect(Math.abs(bottom - view.bottom)).toBeLessThan(2)
  })

  it('pauses on user scrolling and keeps the scroll shared by all lanes', async () => {
    const { root } = mount({ drift: { speed: 120, lanes: [1, -1, 1], idle: 5000, easing: 1 } })
    await wait(300)
    root.scrollTop += 200
    await frames(2)
    const before = tops(root)
    root.scrollTop += 200
    await frames(2)
    const moved = movement(before, tops(root))
    for (const m of moved) expect(m).toBeCloseTo(-200, 0)
  })

  it('unmounts what leaves the view in one lane while other lanes keep theirs', async () => {
    const { root } = mount({ drift: { speed: 400, lanes: [1, -1, 1], easing: 1 } })
    await wait(600)
    await frames(1)
    const view = root.getBoundingClientRect()
    const cells = [...root.querySelectorAll<HTMLElement>('[data-slot]')]
    expect(cells.length).toBeGreaterThan(3)
    // With no overscan, every mounted cell touches the view, per lane,
    // except the five read-ahead items for screen readers.
    const outside = cells.filter((el) => {
      const r = el.getBoundingClientRect()
      return r.bottom <= view.top - 10 || r.top >= view.bottom + 10
    })
    expect(outside.length).toBeLessThanOrEqual(5)
    expect(covered(root, 3, 10)).toBe(true)
  })

  it('stops the page at its top while lanes drifting backward keep looping', async () => {
    const parent = document.createElement('div')
    parent.style.cssText = 'position:relative;width:640px;margin-top:0'
    document.body.append(parent)
    const root = document.createElement('div')
    parent.append(root)
    const flow = createLaneFlow<Product>(root, {
      items: products(120),
      getKey: (p) => p.id,
      getAspectRatio: (p) => p.ratio,
      lanes: 3,
      gap: 10,
      overscan: 0,
      loop: true,
      exhausted: true,
      scroller: 'window',
      drift: { speed: 300, lanes: [1, -1, 1], easing: 1 },
      render: (cell, _product, info) => {
        cell.dataset.slot = String(info.slot)
        cell.dataset.lane = String(info.lane)
      },
    })
    cleanups.push(() => {
      flow.destroy()
      parent.remove()
      scrollTo(0, 0)
    })
    scrollTo(0, 0)
    await wait(500)
    scrollBy(0, -500)
    await frames(2)
    expect(scrollY).toBe(0)
    // The backward lane has moved its items down and filled its start with
    // repetitions from before the first item.
    const top = root.getBoundingClientRect().top
    const backward = [...root.querySelectorAll<HTMLElement>('[data-lane="1"]')]
    expect(backward.some((el) => el.getBoundingClientRect().top <= top + 1)).toBe(true)
    expect(backward.some((el) => Number(el.dataset.slot) < 0)).toBe(true)
  })
})
