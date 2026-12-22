import type { FlowSnapshot } from '../runtime/flow.ts'

const MINIMAP = 72

/**
 * Draws what a flow is doing on top of it: lane boundaries and gaps, each
 * rendered item's index, lane and loop repetition, and a minimap of the
 * viewport, the overscan area and the mounted items. The overlay never
 * changes a position or size and is hidden from assistive technology.
 * Returns a function that removes it.
 */
export function attachDebugOverlay(flow: { inspect(): FlowSnapshot }): () => void {
  const { root } = flow.inspect()
  const doc = root.ownerDocument
  const layer = doc.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.dataset.laneflowDebug = ''
  layer.style.cssText =
    'position:sticky;top:0;inset-inline-start:0;width:0;height:0;overflow:visible;z-index:2147483647;pointer-events:none'
  const canvas = doc.createElement('canvas')
  canvas.style.cssText = 'position:absolute;inset-inline-start:0;top:0'
  layer.append(canvas)
  root.prepend(layer)
  const ctx = canvas.getContext('2d')
  const rtl = getComputedStyle(root).direction === 'rtl'
  let width = 0
  /** Left edge of a box whose `x` counts from the right in right-to-left pages. */
  const left = (x: number, size: number): number => (rtl ? width - x - size : x)
  let frame = requestAnimationFrame(draw)

  function draw(): void {
    frame = requestAnimationFrame(draw)
    if (!ctx) return
    const snap = flow.inspect()
    const vertical = snap.direction === 'vertical'
    width = root.clientWidth
    const height = vertical
      ? Math.min(root.clientHeight || snap.viewSize, snap.viewSize)
      : root.clientHeight
    const ratio = devicePixelRatio || 1
    if (
      canvas.width !== Math.round(width * ratio) ||
      canvas.height !== Math.round(height * ratio)
    ) {
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    // Overlay coordinates: main axis relative to the viewport, cross axis as is.
    const rect = (cross: number, crossSize: number, main: number, mainSize: number): void => {
      if (vertical) ctx.rect(left(cross, crossSize), main, crossSize, mainSize)
      else ctx.rect(left(main, mainSize), cross, mainSize, crossSize)
    }
    const mainExtent = vertical ? height : width
    drawLanes(snap, mainExtent, rect)
    drawCells(snap, vertical)
    drawMinimap(snap, height, vertical)
  }

  function drawLanes(
    snap: FlowSnapshot,
    extent: number,
    rect: (cross: number, crossSize: number, main: number, mainSize: number) => void,
  ): void {
    if (!ctx) return
    for (let lane = 0; lane < snap.laneCount; lane++) {
      const cross = snap.padding + lane * (snap.laneSize + snap.gap)
      ctx.beginPath()
      rect(cross, snap.laneSize, 0, extent)
      ctx.fillStyle = 'rgba(37, 99, 235, 0.06)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.6)'
      ctx.setLineDash([4, 4])
      ctx.stroke()
      if (lane < snap.laneCount - 1) {
        ctx.beginPath()
        rect(cross + snap.laneSize, snap.gap, 0, extent)
        ctx.fillStyle = 'rgba(220, 38, 38, 0.12)'
        ctx.fill()
      }
    }
    ctx.setLineDash([])
  }

  function drawCells(snap: FlowSnapshot, vertical: boolean): void {
    if (!ctx) return
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textBaseline = 'top'
    for (const { rect, start } of snap.cells) {
      const main = start - snap.viewStart
      const x = left(vertical ? rect.x : main, rect.width)
      const y = vertical ? main : rect.y
      ctx.strokeStyle = 'rgba(17, 24, 39, 0.7)'
      ctx.strokeRect(x + 0.5, y + 0.5, rect.width - 1, rect.height - 1)
      const label = `#${rect.index} L${rect.lane}${rect.cycle ? ` ↻${rect.cycle}` : ''}`
      const w = ctx.measureText(label).width + 8
      ctx.fillStyle = rect.cycle ? 'rgba(124, 58, 237, 0.9)' : 'rgba(17, 24, 39, 0.85)'
      ctx.fillRect(x + 4, y + 4, w, 16)
      ctx.fillStyle = '#fff'
      ctx.fillText(label, x + 8, y + 7)
    }
  }

  function drawMinimap(snap: FlowSnapshot, height: number, vertical: boolean): void {
    if (!ctx) return
    // A strip at the trailing edge, showing the overscan window around the viewport.
    const span = snap.viewSize + 4 * snap.overscan
    const length = (vertical ? height : width) - 16
    const scale = length / Math.max(span, 1)
    const thickness = MINIMAP
    const at = (main: number): number => 8 + (main - (snap.viewStart - 2 * snap.overscan)) * scale
    const box = (main: number, size: number, cross: number, crossSize: number): void => {
      const base = (vertical ? width : height) - thickness - 8
      if (vertical) ctx.fillRect(left(base + cross, crossSize), at(main), crossSize, size * scale)
      else ctx.fillRect(left(at(main), size * scale), base + cross, size * scale, crossSize)
    }
    ctx.fillStyle = 'rgba(17, 24, 39, 0.75)'
    box(snap.viewStart - 2 * snap.overscan, span, 0, thickness)
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)'
    box(snap.viewStart - snap.overscan, snap.viewSize + 2 * snap.overscan, 0, thickness)
    ctx.fillStyle = 'rgba(34, 197, 94, 0.45)'
    box(snap.viewStart, snap.viewSize, 0, thickness)
    const laneWidth = (thickness - 8) / Math.max(snap.laneCount, 1)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
    for (const { rect, start } of snap.cells) {
      box(
        start,
        vertical ? rect.height : rect.width,
        4 + rect.lane * laneWidth,
        Math.max(laneWidth - 2, 1),
      )
    }
  }

  return () => {
    cancelAnimationFrame(frame)
    layer.remove()
  }
}
