import { computeLayout } from '@laneflow/core'

interface Product {
  sku: string
  image: { width: number; height: number }
}

const products: Product[] = [
  { sku: 'tee-01', image: { width: 800, height: 1000 } },
  { sku: 'cap-02', image: { width: 800, height: 800 } },
  { sku: 'bag-03', image: { width: 1200, height: 800 } },
  { sku: 'mug-04', image: { width: 800, height: 1000 } },
]

export const layout = computeLayout(
  products,
  {
    getKey: (product) => product.sku,
    getAspectRatio: (product) => product.image.width / product.image.height,
    getExtra: () => 72, // caption and price below the image
    lanes: { 0: 1, 480: 2, 720: 3 },
    gap: 16,
  },
  752, // container width in pixels
)

// layout.laneCount   → 3
// layout.laneSize    → 240
// layout.rects[0]    → { key: 'tee-01', lane: 0, x: 0, y: 0, width: 240, height: 372 }
// layout.rects[3]    → { key: 'mug-04', lane: 2, x: 512, y: 248, width: 240, height: 372 }
// layout.contentSize → 620
