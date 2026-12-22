/** The demos, in sidebar order, with a sketch of each for the overview. */
export interface DemoCard {
  slug: string
  title: string
  description: string
  /** Boxes on a 120 by 80 canvas: x, y, width, height, and the tone. */
  sketch: ReadonlyArray<
    readonly [x: number, y: number, w: number, h: number, tone?: 'accent' | 'soft']
  >
}

export const demos: DemoCard[] = [
  {
    slug: 'product-details',
    title: 'Product details on click',
    description: 'Open a tile into a panel with details, without moving its neighbours.',
    sketch: [
      [6, 6, 24, 30],
      [6, 40, 24, 34],
      [34, 6, 24, 20],
      [34, 30, 24, 44],
      [62, 6, 24, 40],
      [62, 50, 24, 24],
      [90, 6, 24, 26],
      [90, 36, 24, 38],
      [38, 14, 44, 54, 'accent'],
    ],
  },
  {
    slug: 'filter-and-sort',
    title: 'Filter and sort',
    description: 'Products glide to their new places when the filter or the order changes.',
    sketch: [
      [6, 6, 20, 8, 'accent'],
      [30, 6, 20, 8, 'soft'],
      [54, 6, 20, 8, 'soft'],
      [6, 20, 33, 26],
      [6, 50, 33, 24],
      [43, 20, 33, 36],
      [43, 60, 33, 14],
      [80, 20, 34, 18],
      [80, 42, 34, 32],
    ],
  },
  {
    slug: 'gallery',
    title: 'Gallery with lightbox',
    description: 'Page through large pictures while the wall behind follows along.',
    sketch: [
      [6, 6, 24, 30, 'soft'],
      [6, 40, 24, 34, 'soft'],
      [90, 6, 24, 26, 'soft'],
      [90, 36, 24, 38, 'soft'],
      [36, 8, 48, 56, 'accent'],
      [48, 69, 24, 4],
    ],
  },
  {
    slug: 'mixed-feed',
    title: 'Mixed feed',
    description: 'Quotes, running deals and links to guides between the products.',
    sketch: [
      [6, 6, 33, 28],
      [6, 38, 33, 36, 'accent'],
      [43, 6, 33, 18, 'soft'],
      [43, 28, 33, 46],
      [80, 6, 34, 40],
      [80, 50, 34, 24, 'accent'],
    ],
  },
  {
    slug: 'marquee',
    title: 'Logo marquee',
    description: 'Endless rows that run against each other, with a pause button.',
    sketch: [
      [0, 20, 22, 16, 'soft'],
      [27, 20, 34, 16],
      [66, 20, 24, 16, 'accent'],
      [95, 20, 25, 16, 'soft'],
      [0, 44, 34, 16, 'soft'],
      [39, 44, 22, 16, 'accent'],
      [66, 44, 30, 16],
      [101, 44, 19, 16, 'soft'],
    ],
  },
  {
    slug: 'shop-window',
    title: 'Shop window screen',
    description: 'Runs on its own, reacts to touch and recovers when people leave.',
    sketch: [
      [38, 0, 13, 24],
      [38, 27, 13, 30],
      [54, 0, 13, 34],
      [54, 37, 13, 20],
      [70, 0, 13, 18],
      [70, 21, 13, 36],
      [36, 54, 49, 26, 'accent'],
    ],
  },
]
