/**
 * Wheel handling for horizontal lanes:
 * - `auto`: redirect a mouse wheel to horizontal scrolling only when nothing
 *   around the flow can scroll vertically
 * - `native`: never redirect
 * - `horizontal`: always redirect
 * Sideways deltas (trackpads) and zoom gestures (Ctrl/Cmd) are never touched.
 */
export type WheelMode = 'auto' | 'native' | 'horizontal'

const LINE = 16

/** True if an ancestor of `el`, or the page, can scroll vertically. */
export function ancestorScrollsVertically(el: HTMLElement): boolean {
  const doc = el.ownerDocument
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p === doc.body || p.scrollHeight <= p.clientHeight) continue
    const overflow = getComputedStyle(p).overflowY
    if (p === doc.documentElement) {
      return (
        overflow !== 'hidden' &&
        overflow !== 'clip' &&
        getComputedStyle(doc.body).overflowY !== 'hidden'
      )
    }
    if (overflow === 'auto' || overflow === 'scroll') return true
  }
  return false
}

export function createWheelHandler(
  scroller: HTMLElement,
  mode: WheelMode | undefined,
  /** `-1` in right-to-left pages, where scrolling forward goes left. */
  flip = 1,
): (event: WheelEvent) => void {
  return (event) => {
    if (event.ctrlKey || event.metaKey || event.deltaX || !event.deltaY) return
    if (mode !== 'horizontal' && ancestorScrollsVertically(scroller)) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? scroller.clientWidth : 1
    scroller.scrollLeft += event.deltaY * unit * flip
  }
}
