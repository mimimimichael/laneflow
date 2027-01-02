<script lang="ts">
import { LaneFlow } from '@laneflow/svelte'

interface Product {
  id: string
  name: string
  price: number
  image: string
  ratio: number
}

type Story =
  | { type: 'quote'; id: string; text: string; author: string }
  | { type: 'deal'; id: string; title: string; ends: number }
  | { type: 'guide'; id: string; title: string; href: string; image: string; ratio: number }

type Entry = ({ type: 'product' } & Product) | Story

let { products, stories }: { products: readonly Product[]; stories: readonly Story[] } = $props()

/** Puts one story after every `every` products, as long as there are stories. */
function mix(products: readonly Product[], stories: readonly Story[], every: number): Entry[] {
  return products.flatMap((product, i): Entry[] => {
    const story = (i + 1) % every === 0 ? stories[(i + 1) / every - 1] : undefined
    return story ? [{ type: 'product', ...product }, story] : [{ type: 'product', ...product }]
  })
}

let frame: HTMLDivElement | undefined = $state()
const items = $derived(mix(products, stories, 4))

function dealTimer(ends: number) {
  return (node: Element) => {
    const time = node as HTMLTimeElement
    const tick = () => {
      const left = Math.max(0, ends - Date.now())
      time.textContent = new Date(left).toISOString().slice(11, 19)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }
}

$effect(() => {
  const element = frame
  if (!element) return
  const root = element.querySelector<HTMLElement>(':scope > div')
  if (root) root.id = 'feed'
})
</script>

<div class="shop" bind:this={frame}>
  <LaneFlow
    label="Products and stories"
    items={items}
    exhausted
    getKey={(entry) => entry.id}
    getAspectRatio={(entry) => ('ratio' in entry ? entry.ratio : 4)}
    getExtra={(entry, _index, { rem }) => {
      if (entry.type === 'product') return 3.75 * rem
      if (entry.type === 'quote') return 11 * rem
      return entry.type === 'deal' ? 9 * rem : 0
    }}
    getLabel={(entry) =>
      entry.type === 'product'
        ? entry.name
        : entry.type === 'quote'
          ? `Quote by ${entry.author}`
          : entry.title}
    lanes={{ 0: 2, 560: 3, 840: 4 }}
    gap={14}
    padding={14}
  >
    {#snippet item(entry)}
      {#if entry.type === 'product'}
        <div class="tile">
          <img src={entry.image} alt="" />
          <span class="name">{entry.name}</span><span class="price">€{entry.price}</span>
        </div>
      {:else if entry.type === 'quote'}
        <blockquote class="quote">
          <p>{entry.text}</p>
          <footer>{entry.author}</footer>
        </blockquote>
      {:else if entry.type === 'deal'}
        <div class="deal">
          <strong>{entry.title}</strong><span>Ends in</span>
          <time {@attach dealTimer(entry.ends)}></time>
        </div>
      {:else}
        <a class="guide" href={entry.href}>
          <img src={entry.image} alt="" /><span>{entry.title}</span>
        </a>
      {/if}
    {/snippet}
  </LaneFlow>
</div>
