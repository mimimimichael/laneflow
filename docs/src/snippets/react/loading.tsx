import { LaneFlow } from '@laneflow/react'
import { useState } from 'react'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

interface Page {
  items: Product[]
  next: string | null
}

async function fetchPage(after: string | null, signal: AbortSignal): Promise<Page> {
  const response = await fetch(`/api/products?after=${after ?? ''}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as Page
}

export function Catalog() {
  const [products, setProducts] = useState<Product[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [exhausted, setExhausted] = useState(false)
  const [failed, setFailed] = useState(false)

  // Fires once per reached end. While the promise runs, the feed is busy and
  // asks for nothing else; if it rejects, the next scroll asks again.
  async function loadMore({ signal }: { signal: AbortSignal }) {
    try {
      const page = await fetchPage(cursor, signal)
      setProducts((loaded) => [...loaded, ...page.items])
      setCursor(page.next)
      setExhausted(page.next === null)
      setFailed(false)
    } catch (error) {
      if (!signal.aborted) setFailed(true)
      throw error
    }
  }

  return (
    <div style={{ position: 'relative', height: 600 }}>
      <LaneFlow
        label="Products"
        items={products}
        getKey={(product) => product.sku}
        getAspectRatio={(product) => product.width / product.height}
        lanes={{ 0: 2, 640: 3, 960: 4 }}
        exhausted={exhausted}
        onEndReached={loadMore}
      >
        {(product) => <a href={`/p/${product.sku}`}>{product.name}</a>}
      </LaneFlow>
      {failed && <p role="status">Could not load more products. Scroll to try again.</p>}
    </div>
  )
}
