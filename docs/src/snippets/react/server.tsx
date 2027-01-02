import { LaneFlow } from '@laneflow/react'

interface Product {
  sku: string
  name: string
  ratio: number
}

export function Catalog({ products }: { products: Product[] }) {
  return (
    <div style={{ position: 'relative', height: 600 }}>
      <LaneFlow
        label="Products"
        items={products}
        getKey={(product) => product.sku}
        getAspectRatio={(product) => product.ratio}
        getExtra={() => 56}
        lanes={{ 0: 2, 640: 3, 960: 4 }}
        gap={12}
        serverCount={24}
        id="catalog"
      >
        {(product) => <a href={`/p/${product.sku}`}>{product.name}</a>}
      </LaneFlow>
    </div>
  )
}
