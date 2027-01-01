import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

// Every drift test runs against both engines.
let engine: 'compositor' | 'frame' = 'compositor'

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
    drift:
      options.drift && typeof options.drift === 'object'
        ? { engine, ...options.drift }
        : options.drift && { engine },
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

for (const which of ['compositor', 'frame'] as const)
  describe(`drift (${which} engine)`, () => {
    beforeEach(() => {
      engine = which
    })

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

    it('changes speed while drifting without a jump', async () => {
      const { root, flow } = mount({ drift: { speed: 60, easing: 1 } })
      await wait(1500)
      const before = tops(root)
      flow.update({ drift: { speed: 120, easing: 1, engine } })
      await frames(2)
      const atChange = tops(root)
      // Two frames at 120 px/s, not the 90 px the old speed covered so far.
      const [jump] = movement(before, atChange)
      expect(Math.abs(jump as number)).toBeLessThan(12)
      await wait(500)
      const [moved] = movement(atChange, tops(root))
      // About 60 px in 500 ms at the new speed.
      expect(moved).toBeLessThan(-40)
      expect(moved).toBeGreaterThan(-80)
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

    it('keeps drifting when the page is clicked outside the flow', async () => {
      const { root } = mount({ drift: { speed: 300, idle: 5000, easing: 1 } })
      const outside = document.createElement('button')
      document.body.append(outside)
      cleanups.push(() => outside.remove())
      await wait(200)
      const before = tops(root)
      outside.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
      )
      dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }))
      await frames(1)
      await wait(300)
      expect(movement(before, tops(root))[0]).toBeLessThan(-30)
    })

    it('keeps drifting on input when ignoreInput is set', async () => {
      const { root } = mount({
        drift: { speed: 300, idle: 5000, easing: 1, ignoreInput: true },
      })
      const button = document.createElement('button')
      root.append(button)
      cleanups.push(() => button.remove())
      await wait(200)
      const before = tops(root)
      root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
      dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch' }))
      root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      root.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', screenX: 1 }))
      button.focus({ preventScroll: true })
      root.dispatchEvent(new WheelEvent('wheel', { deltaY: 0 }))
      root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      await frames(1)
      await wait(300)
      expect(movement(before, tops(root))[0]).toBeLessThan(-30)
    })

    it('still pauses and resumes from the app when input is ignored', async () => {
      const { root, flow } = mount({
        drift: { speed: 300, idle: 100, easing: 1, ignoreInput: true },
      })
      await wait(100)
      flow.pause()
      expect(flow.paused).toBe(true)
      await frames(1)
      const before = tops(root)
      await wait(400)
      expect(movement(before, tops(root))[0]).toBe(0)
      flow.resume()
      await wait(200)
      expect(movement(before, tops(root))[0]).toBeLessThan(-20)
    })

    it('starts moving at once when ignoreInput is turned on during a hold', async () => {
      const { root, flow } = mount({ drift: { speed: 300, idle: 5000, easing: 1 } })
      await wait(150)
      root.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      await frames(1)
      const held = tops(root)
      await wait(200)
      expect(movement(held, tops(root))[0]).toBe(0)
      flow.update({ drift: { speed: 300, idle: 5000, easing: 1, ignoreInput: true, engine } })
      await frames(2)
      const before = tops(root)
      await wait(300)
      expect(movement(before, tops(root))[0]).toBeLessThan(-30)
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
        // Under a viewport per 500 ms, so the compositor engine drives too.
        drift: { speed: 800, lanes: [-1, 1, -1], easing: 1 },
      })
      for (let i = 0; i < 20; i++) {
        await wait(50)
        expect(covered(root, 3, 10)).toBe(true)
      }
    })

    it('stays covered while the main thread is blocked', async () => {
      const { root } = mount({ drift: { speed: 800, lanes: [-1, 1, -1], easing: 1 } })
      await wait(400)
      const end = performance.now() + 400
      while (performance.now() < end);
      // The compositor moved on meanwhile; the next frame shows where the lanes are.
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(covered(root, 3, 10)).toBe(true)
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
      const { root } = mount({
        items: products(30),
        loop: false,
        drift: { speed: 5000, easing: 1 },
      })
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
      // With no overscan, every mounted cell is near the view, per lane,
      // except the five read-ahead items for screen readers. The compositor
      // engine also keeps what drift reaches before its next update mounted:
      // 400 px/s for 500 ms, with a margin of half.
      const reach = engine === 'compositor' ? 300 : 0
      const outside = cells.filter((el) => {
        const r = el.getBoundingClientRect()
        return r.bottom <= view.top - 10 - reach || r.top >= view.bottom + 10 + reach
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

describe('drift engines', () => {
  beforeEach(() => {
    engine = 'compositor'
  })

  it('drives cells with Web Animations by default, and from frames with the frame engine', async () => {
    const compositor = mount({ drift: { speed: 60, easing: 1 } }).root
    const frame = mount({ drift: { speed: 60, easing: 1, engine: 'frame' } }).root
    await wait(200)
    const animated = (root: HTMLElement): number =>
      [...root.querySelectorAll<HTMLElement>('[data-slot]')].filter(
        (el) => el.getAnimations().length > 0,
      ).length
    expect(animated(compositor)).toBeGreaterThan(3)
    expect(animated(frame)).toBe(0)
    const before = tops(compositor)
    await wait(500)
    const [moved] = movement(before, tops(compositor))
    // About 30 px in 500 ms.
    expect(moved).toBeLessThan(-15)
    expect(moved).toBeGreaterThan(-45)
  })

  it('falls back to frames for drift faster than a viewport per update', async () => {
    const { root } = mount({ drift: { speed: 5000, easing: 1 } })
    await wait(200)
    const animated = [...root.querySelectorAll<HTMLElement>('[data-slot]')].some(
      (el) => el.getAnimations().length > 0,
    )
    expect(animated).toBe(false)
  })

  it('continues where it stopped after the tab was hidden', async () => {
    const { root } = mount({ drift: { speed: 200, easing: 1 } })
    await wait(300)
    const hidden = (value: boolean): void => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    cleanups.push(() => {
      Reflect.deleteProperty(document, 'hidden')
    })
    hidden(true)
    const before = tops(root)
    await wait(1000)
    hidden(false)
    await frames(2)
    const [moved] = movement(before, tops(root))
    // 200 px would have passed while hidden; only the frames since showing count.
    expect(Math.abs(moved as number)).toBeLessThan(60)
  })

  it('stops at the end of content without looping', async () => {
    const { root, flow } = mount({
      items: products(12),
      loop: false,
      drift: { speed: 600, easing: 1 },
    })
    await wait(1500)
    const view = root.getBoundingClientRect()
    const cells = [...root.querySelectorAll<HTMLElement>('[data-slot]')]
    const bottoms = cells.map((el) => el.getBoundingClientRect().bottom)
    // Every lane stopped with its last item at the bottom, not beyond.
    expect(Math.max(...bottoms)).toBeGreaterThan(view.bottom - 2)
    expect(Math.max(...bottoms)).toBeLessThan(view.bottom + 2)
    expect(flow.inspect().cells.length).toBeGreaterThan(0)
  })
})
