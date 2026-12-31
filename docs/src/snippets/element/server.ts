import { renderToHtml } from '@laneflow/core/server'

interface Product {
  sku: string
  name: string
  ratio: number
}

declare const products: Product[]
declare function escapeHtml(text: string): string

/** Shared by the server and the client, so both compute the same layout. */
export const layoutOptions = {
  getKey: (product: Product) => product.sku,
  getAspectRatio: (product: Product) => product.ratio,
  getExtra: () => 56,
  lanes: { 0: 2, 640: 3, 960: 4 },
  gap: 12,
}

// A <style> element and <lane-flow> with the first 24 items, positioned by CSS.
export const html = renderToHtml(
  products,
  { ...layoutOptions, tagName: 'lane-flow', id: 'catalog', count: 24, label: 'Products' },
  (product) => `<a href="/p/${product.sku}">${escapeHtml(product.name)}</a>`,
)
