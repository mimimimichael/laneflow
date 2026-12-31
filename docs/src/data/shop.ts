/// <reference types="vite/client" />
/** Sample data for the demos: products with photos, prints of them, and drawn brand logos. */
import { type ProductData, productData } from './products.ts'

const small = import.meta.glob<string>('../assets/products/small/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
const large = import.meta.glob<string>('../assets/products/large/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

function picture(size: 'small' | 'large', id: string): string {
  const url = (size === 'small' ? small : large)[`../assets/products/${size}/${id}.webp`]
  if (!url) throw new Error(`No ${size} picture for ${id}`)
  return url
}

export interface Product extends ProductData {
  image: string
}

/** Every product once: for lists where a picture must not come back, such as looping lanes. */
export const products: Product[] = productData.map((product) => ({
  ...product,
  image: picture('small', product.id),
}))

/** Every product three times, far enough apart that no two copies are in view at once. */
export const catalog: Product[] = [1, 2, 3].flatMap((round) =>
  products.map((product) => ({ ...product, id: `${product.id}-${round}` })),
)

export interface Print {
  id: string
  title: string
  width: number
  height: number
  /** A small picture for the wall. */
  thumbnail: string
  /** The large picture for the lightbox. */
  image: string
}

export const prints: Print[] = productData.map(({ id, name, ratio }) => ({
  id,
  title: name,
  width: Math.round(1600 * Math.min(1, ratio)),
  height: Math.round(1600 / Math.max(1, ratio)),
  thumbnail: picture('small', id),
  image: picture('large', id),
}))

const at = <T>(list: readonly T[], index: number): T => list[index % list.length] as T

export interface Brand {
  name: string
  image: string
  width: number
  height: number
}

const marks = [
  '<circle cx="24" cy="32" r="16"/>',
  '<path d="M8 48L24 16l16 32z"/>',
  '<path d="M8 16h14v32H8zM26 16h14v14H26z"/>',
  '<path d="M8 32a16 16 0 0 1 32 0zM8 36h32v10H8z"/>',
  '<path d="M24 14l16 18-16 18L8 32z"/>',
]
const brandNames =
  'Nordlicht,Kaminski,Plume,Ostra,Halden,Velvetine,Tide & Co,Marlow,Quint,Lumen,Bergamo,Fable,Sorrel,Oak Lane,Mirabel,Pico'.split(
    ',',
  )

export const brands: Brand[] = brandNames.map((name, i) => {
  const text = name.length * 17
  const width = 56 + text + 8
  const font = at(['Georgia, serif', 'Helvetica, Arial, sans-serif'], i)
  return {
    name,
    width,
    height: 64,
    image: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 64" width="${width}" height="64" fill="#3b3833">${at(marks, i)}<text x="52" y="43" font-family="${font}" font-size="32" font-weight="${i % 3 ? 700 : 400}" textLength="${text}" lengthAdjust="spacingAndGlyphs">${name.replace('&', '&amp;')}</text></svg>`,
    )}`,
  }
})
