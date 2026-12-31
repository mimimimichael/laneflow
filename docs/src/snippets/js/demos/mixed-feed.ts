import { createLaneFlow } from '@laneflow/core'

interface Product {
  id: string
  name: string
  price: number
  image: string
  ratio: number
}

/** What stands between the products. */
export type Story =
  | { type: 'quote'; id: string; text: string; author: string }
  | { type: 'deal'; id: string; title: string; ends: number }
  | { type: 'guide'; id: string; title: string; href: string; image: string; ratio: number }

type Entry = ({ type: 'product' } & Product) | Story

/** Puts one story after every `every` products, as long as there are stories. */
function mix(products: readonly Product[], stories: readonly Story[], every: number): Entry[] {
  return products.flatMap((product, i): Entry[] => {
    const story = (i + 1) % every === 0 ? stories[(i + 1) / every - 1] : undefined
    return story ? [{ type: 'product', ...product }, story] : [{ type: 'product', ...product }]
  })
}

function markup(entry: Entry): string {
  switch (entry.type) {
    case 'product':
      return `<div class="tile"><img src="${entry.image}" alt="" />
        <span class="name">${entry.name}</span><span class="price">€${entry.price}</span></div>`
    case 'quote':
      return `<blockquote class="quote"><p>${entry.text}</p><footer>${entry.author}</footer></blockquote>`
    case 'deal':
      return `<div class="deal"><strong>${entry.title}</strong><span>Ends in</span><time></time></div>`
    case 'guide':
      return `<a class="guide" href="${entry.href}"><img src="${entry.image}" alt="" /><span>${entry.title}</span></a>`
  }
}

/** One flow of products, quotes, a running deal and links to guides. */
export function mixedFeed(
  root: HTMLElement,
  products: readonly Product[],
  stories: readonly Story[],
): () => void {
  const timers = new WeakMap<HTMLElement, ReturnType<typeof setInterval>>()

  const flow = createLaneFlow<Entry>(root, {
    label: 'Products and stories',
    items: mix(products, stories, 4),
    exhausted: true,
    getKey: (entry) => entry.id,
    // Pictures keep their format. Text gets a flat box plus room that grows
    // with the reader's text size, so it fits in narrow lanes too.
    getAspectRatio: (entry) => ('ratio' in entry ? entry.ratio : 4),
    getExtra(entry, _index, { rem }) {
      if (entry.type === 'product') return 3.75 * rem
      if (entry.type === 'quote') return 11 * rem
      return entry.type === 'deal' ? 9 * rem : 0
    },
    getLabel: (entry) =>
      entry.type === 'product'
        ? entry.name
        : entry.type === 'quote'
          ? `Quote by ${entry.author}`
          : entry.title,
    lanes: { 0: 2, 560: 3, 840: 4 },
    gap: 14,
    padding: 14,
    render(cell, entry) {
      clearInterval(timers.get(cell))
      cell.innerHTML = markup(entry)
      if (entry.type !== 'deal') return
      const time = cell.querySelector('time') as HTMLTimeElement
      const tick = () => {
        const left = Math.max(0, entry.ends - Date.now())
        time.textContent = new Date(left).toISOString().slice(11, 19)
      }
      tick()
      timers.set(cell, setInterval(tick, 1000))
    },
    // Runs before a cell is removed: stop what `render` started. A video
    // would pause here.
    release: (cell) => clearInterval(timers.get(cell)),
  })
  return () => flow.destroy()
}
