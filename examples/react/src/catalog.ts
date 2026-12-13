/** A product of the example catalog. */
export interface Product {
  id: number
  name: string
  price: string
  ratio: number
  hue: number
}

export const CATEGORIES = ['All', 'Prints', 'Posters', 'Cards'] as const
export type Category = (typeof CATEGORIES)[number]

const FORMATS: Record<Category, number[]> = {
  All: [1, 4 / 5, 3 / 4, 16 / 9, 2 / 3, 5 / 4],
  Prints: [4 / 5, 3 / 4, 5 / 4],
  Posters: [2 / 3, 3 / 4],
  Cards: [1, 16 / 9, 3 / 2],
}
const SIZES: Record<Category, number> = { All: 180, Prints: 72, Posters: 48, Cards: 30 }
const PAGE = 36

/** Total number of products in a category. */
export const total = (category: Category): number => SIZES[category]

/**
 * Loads one page of a category, as a server would: after a short delay.
 * Pages are deterministic, so the server and the client agree on the first one.
 */
export function firstPage(category: Category): Product[] {
  return page(category, 0)
}

export async function fetchPage(category: Category, offset: number): Promise<Product[]> {
  await new Promise((resolve) => setTimeout(resolve, 250))
  return page(category, offset)
}

function page(category: Category, offset: number): Product[] {
  const formats = FORMATS[category]
  const seed = CATEGORIES.indexOf(category) * 1000
  return Array.from({ length: Math.max(0, Math.min(PAGE, SIZES[category] - offset)) }, (_, i) => {
    const n = offset + i
    const id = seed + n
    return {
      id,
      name: `${category === 'All' ? 'Product' : category.slice(0, -1)} ${String(n + 1).padStart(3, '0')}`,
      price: `€${(9 + ((id * 37) % 90)).toFixed(2)}`,
      ratio: formats[(n * 7) % formats.length] ?? 1,
      hue: (id * 47) % 360,
    }
  })
}
