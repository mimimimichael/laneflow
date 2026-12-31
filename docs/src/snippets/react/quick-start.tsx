import { LaneFlow } from '@laneflow/react'

interface Product {
  sku: string
  name: string
  width: number
  height: number
}

export function Products({
  products,
  exhausted,
  loadMore,
}: {
  products: Product[]
  exhausted: boolean
  loadMore: () => Promise<void>
}) {
  return (
    <div style={{ position: 'relative', height: 600 }}>
      <LaneFlow
        label="Products"
        items={products}
        getKey={(product) => product.sku}
        getAspectRatio={(product) => product.width / product.height}
        getExtra={() => 56}
        lanes={{ 0: 2, 640: 3, 960: 4 }}
        gap={12}
        exhausted={exhausted}
        onEndReached={loadMore}
      >
        {(product) => <a href={`/p/${product.sku}`}>{product.name}</a>}
      </LaneFlow>
    </div>
  )
}
