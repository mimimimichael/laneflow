import { afterEach, describe, expect, it } from 'vitest'
import { createLaneFlow, type LaneFlow } from '../runtime/flow.ts'
import { attachDebugOverlay } from './overlay.ts'

const frames = async (count = 2): Promise<void> => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function mount(direction: 'vertical' | 'horizontal'): {
  flow: LaneFlow<number>
  root: HTMLElement
} {
  const parent = document.createElement('div')
  parent.style.cssText = 'position:relative;width:640px;height:480px'
  document.body.append(parent)
  const root = document.createElement('div')
  parent.append(root)
  const flow = createLaneFlow<number>(root, {
    items: Array.from({ length: 300 }, (_, i) => i),
    getKey: (i) => i,
    getAspectRatio: (i) => 0.6 + (i % 7) / 7,
    lanes: 3,
    gap: 12,
    direction,
    render: (cell, i) => {
      cell.dataset.key = String(i)
    },
  })
  cleanups.push(() => {
    flow.destroy()
    parent.remove()
  })
  return { flow, root }
}

const boxes = (root: HTMLElement): string[] =>
  [...root.querySelectorAll<HTMLElement>('[data-key]')].map((el) => {
    const r = el.getBoundingClientRect()
    return `${el.dataset.key}:${r.x},${r.y},${r.width},${r.height}`
  })

describe('debug overlay', () => {
  for (const direction of ['vertical', 'horizontal'] as const) {
    it(`does not move or resize anything (${direction})`, async () => {
      const { flow, root } = mount(direction)
      root.scrollTop = 900
      root.scrollLeft = 900
      await frames()
      const before = boxes(root)
      const scroll = [root.scrollTop, root.scrollLeft, root.scrollHeight, root.scrollWidth]
      const detach = attachDebugOverlay(flow)
      await frames(3)
      expect(boxes(root)).toEqual(before)
      expect([root.scrollTop, root.scrollLeft, root.scrollHeight, root.scrollWidth]).toEqual(scroll)
      detach()
      await frames()
      expect(boxes(root)).toEqual(before)
      expect(root.querySelector('[data-laneflow-debug]')).toBeNull()
    })
  }

  it('draws over the viewport and is hidden from assistive technology', async () => {
    const { flow, root } = mount('vertical')
    cleanups.unshift(attachDebugOverlay(flow))
    await frames(3)
    const layer = root.querySelector('[data-laneflow-debug]') as HTMLElement
    expect(layer.getAttribute('aria-hidden')).toBe('true')
    const canvas = layer.querySelector('canvas') as HTMLCanvasElement
    const view = root.getBoundingClientRect()
    const box = canvas.getBoundingClientRect()
    expect(box.top).toBeCloseTo(view.top, 0)
    expect(box.width).toBeCloseTo(root.clientWidth, 0)
    // Something was drawn: lanes, labels and the minimap.
    const pixels =
      canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? []
    let painted = 0
    for (let i = 3; i < pixels.length; i += 4) if ((pixels[i] as number) > 0) painted++
    expect(painted).toBeGreaterThan(1000)
    // It stays on the viewport while scrolling.
    root.scrollTop = 3000
    await frames(3)
    expect(canvas.getBoundingClientRect().top).toBeCloseTo(view.top, 0)
  })
})
