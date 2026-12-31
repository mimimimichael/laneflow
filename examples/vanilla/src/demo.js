import { createLaneFlow } from '@laneflow/core'

const PAGE = 60
const TOTAL = 240
const CAPTION = 56

/** A fake catalog: deterministic products with varied image formats. */
export function fetchPage(offset) {
  const formats = [1, 4 / 5, 3 / 4, 16 / 9, 2 / 3, 5 / 4]
  return Array.from({ length: Math.min(PAGE, TOTAL - offset) }, (_, i) => {
    const id = offset + i
    return {
      id,
      name: `Product ${String(id + 1).padStart(3, '0')}`,
      price: `€${(9 + ((id * 37) % 90)).toFixed(2)}`,
      ratio: formats[(id * 7) % formats.length],
      hue: (id * 47) % 360,
    }
  })
}

/** Markup of a product tile; `overlay` puts the caption over the image. */
export function tile(product, overlay) {
  return `
    <article class="lf-tile${overlay ? ' lf-overlay' : ''}">
      <div class="lf-image" style="background:linear-gradient(135deg,hsl(${product.hue} 70% 55%),hsl(${product.hue + 40} 70% 40%))">${product.id + 1}</div>
      <div class="lf-caption"><strong>${product.name}</strong><span class="lf-price">${product.price}</span></div>
    </article>`
}

/**
 * Layout options of the product catalog, shared by the client and the server
 * so that server-rendered items hydrate without a shift.
 */
export const catalogOptions = {
  label: 'Products',
  getKey: (product) => product.id,
  getAspectRatio: (product) => product.ratio,
  getExtra: () => CAPTION,
  lanes: { 0: 2, 640: 3, 960: 4, 1280: 5 },
  gap: 12,
  padding: 12,
}

/**
 * Mounts a product flow into `element`: loads pages while you scroll, and
 * loops endlessly once the catalog is exhausted. Returns the flow and a
 * `status` callback target for showing what happens.
 * Further options are passed on to `createLaneFlow`.
 *
 * @param {HTMLElement} element
 * @param {{ direction?: 'vertical' | 'horizontal', onStatus?: (text: string) => void } & Record<string, unknown>} [options]
 */
export function createDemo(
  element,
  { direction = 'vertical', onStatus = () => {}, ...extra } = {},
) {
  let items = fetchPage(0)
  const horizontal = direction === 'horizontal'

  const flow = createLaneFlow(element, {
    label: 'Products',
    items,
    getKey: (product) => product.id,
    getAspectRatio: (product) => product.ratio,
    // Vertical lanes: the caption sits below the image and adds a fixed height.
    // Horizontal lanes: the caption overlays the image, so the image keeps its format.
    getExtra: () => (horizontal ? 0 : CAPTION),
    lanes: horizontal ? { 0: 1, 360: 2, 640: 3 } : { 0: 2, 640: 3, 960: 4, 1280: 5 },
    gap: 12,
    padding: 12,
    direction,
    loop: true,
    render(cell, product) {
      cell.innerHTML = tile(product, horizontal)
    },
    onEndReached() {
      onStatus(`Loading items ${items.length + 1} to ${Math.min(items.length + PAGE, TOTAL)}…`)
      // Simulates a network request.
      return new Promise((resolve) => setTimeout(resolve, 400)).then(() => {
        items = items.concat(fetchPage(items.length))
        const exhausted = items.length >= TOTAL
        flow.update({ items, exhausted })
        onStatus(
          exhausted
            ? `All ${TOTAL} items loaded, now looping endlessly.`
            : `${items.length} items loaded.`,
        )
      })
    },
    ...extra,
  })
  onStatus(`${items.length} items loaded.`)
  return flow
}

/**
 * Mounts an unattended screen: every second lane drifts backward, the
 * catalog loops endlessly, and touching or hovering pauses the motion until
 * the screen has been left alone for a few seconds.
 *
 * @param {HTMLElement} element
 * @param {{ idle?: number }} [options]
 */
export function createSignage(element, { idle = 3000 } = {}) {
  return createLaneFlow(element, {
    label: 'Products on screen',
    items: fetchPage(0).concat(fetchPage(PAGE)),
    getKey: (product) => product.id,
    getAspectRatio: (product) => product.ratio,
    lanes: { 0: 2, 640: 4, 1200: 6 },
    gap: 12,
    padding: 12,
    loop: true,
    exhausted: true,
    drift: { speed: 40, lanes: [1, -1], idle },
    render(cell, product) {
      cell.innerHTML = tile(product, true)
    },
  })
}
