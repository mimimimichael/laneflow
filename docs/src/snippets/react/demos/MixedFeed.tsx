import { LaneFlow } from '@laneflow/react'
import { useEffect, useMemo, useRef, useState } from 'react'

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

/** Puts one story after every `every` products, as long as there are stories. */
function mix(products: readonly Product[], stories: readonly Story[], every: number): Entry[] {
  return products.flatMap((product, i): Entry[] => {
    const story = (i + 1) % every === 0 ? stories[(i + 1) / every - 1] : undefined
    const entry: Entry = { type: 'product', ...product }
    return story ? [entry, story] : [entry]
  })
}

/** The scroller of the flow inside its positioned container. */
function scroller(container: HTMLElement): HTMLElement {
  return (
    container.querySelector<HTMLElement>('[data-laneflow-content]')?.parentElement ??
    container.querySelector<HTMLElement>(':scope > div') ??
    container
  )
}

/** A deal whose clock runs while its cell is mounted. */
function Deal({ title, ends }: { title: string; ends: number }) {
  const [left, setLeft] = useState(() => Math.max(0, ends - Date.now()))

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, ends - Date.now()))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [ends])

  return (
    <div className="deal">
      <strong>{title}</strong>
      <span>Ends in</span>
      <time>{new Date(left).toISOString().slice(11, 19)}</time>
    </div>
  )
}

function EntryView({ entry }: { entry: Entry }) {
  switch (entry.type) {
    case 'product':
      return (
        <div className="tile">
          <img src={entry.image} alt="" />
          <span className="name">{entry.name}</span>
          <span className="price">€{entry.price}</span>
        </div>
      )
    case 'quote':
      return (
        <blockquote className="quote">
          <p>{entry.text}</p>
          <footer>{entry.author}</footer>
        </blockquote>
      )
    case 'deal':
      return <Deal title={entry.title} ends={entry.ends} />
    case 'guide':
      return (
        <a className="guide" href={entry.href}>
          <img src={entry.image} alt="" />
          <span>{entry.title}</span>
        </a>
      )
  }
}

/** One flow of products, quotes, a running deal and links to guides. */
export function MixedFeed({
  products,
  stories,
}: {
  products: readonly Product[]
  stories: readonly Story[]
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const items = useMemo(() => mix(products, stories, 4), [products, stories])

  useEffect(() => {
    const container = containerRef.current
    if (container) scroller(container).id = 'feed'
  }, [])

  return (
    <div className="shop" ref={containerRef}>
      <LaneFlow
        label="Products and stories"
        items={items}
        exhausted
        getKey={(entry) => entry.id}
        // Pictures keep their format. Text gets a flat box plus room that grows
        // with the reader's text size, so it fits in narrow lanes too.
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
              : entry.title
        }
        lanes={{ 0: 2, 560: 3, 840: 4 }}
        gap={14}
        padding={14}
      >
        {(entry) => <EntryView entry={entry} />}
      </LaneFlow>
    </div>
  )
}
