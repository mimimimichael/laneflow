/** Sample data for the demos: a small home store with drawn products, prints and brands. */

const uri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`

const at = <T>(list: readonly T[], index: number): T => list[index % list.length] as T

/** Background, main, dark and light color of a picture. */
type Palette = readonly [background: string, main: string, dark: string, light: string]

const palettes: Palette[] = [
  ['#efe3d3', '#c8553d', '#6b2a1e', '#f7f1e8'],
  ['#d9e4dd', '#3f7d6b', '#1f4038', '#f1f6f2'],
  ['#e6dff0', '#6d5aa8', '#37295f', '#f7f4fb'],
  ['#f6dfae', '#d98e04', '#6e4502', '#fff7e2'],
  ['#d5e3ee', '#33658a', '#17324a', '#f2f7fb'],
  ['#f3d9d4', '#b5475c', '#5c1f2c', '#fdf3f1'],
  ['#dedbd2', '#57534a', '#2b2924', '#faf8f2'],
]

/** Each drawing fills a 200 by 200 box. */
const drawings = {
  lamp: ([, main, dark, light]: Palette) =>
    `<path d="M62 100h76l26 84H36z" fill="${light}" opacity=".55"/><path d="M97 90h6v84h-6z" fill="${dark}"/><path d="M72 28h56l24 68H48z" fill="${main}"/><rect x="66" y="172" width="68" height="10" rx="5" fill="${dark}"/>`,
  pendant: ([, main, dark, light]: Palette) =>
    `<path d="M98.5 0h3v66h-3z" fill="${dark}"/><path d="M40 128a60 60 0 0 1 120 0z" fill="${main}"/><circle cx="100" cy="130" r="15" fill="${light}"/><path d="M40 128h120v7H40z" fill="${dark}"/>`,
  chair: ([, main, dark, light]: Palette) =>
    `<path d="M64 118l-12 68M136 118l12 68M84 118l-4 60M116 118l4 60" stroke="${dark}" stroke-width="7" stroke-linecap="round"/><rect x="56" y="18" width="88" height="78" rx="26" fill="${main}"/><rect x="70" y="32" width="60" height="50" rx="16" fill="${light}" opacity=".25"/><rect x="48" y="98" width="104" height="24" rx="12" fill="${main}"/>`,
  stool: ([, main, dark]: Palette) =>
    `<path d="M66 76L48 182M134 76l18 106M58 136h84" stroke="${dark}" stroke-width="8" stroke-linecap="round"/><rect x="42" y="54" width="116" height="26" rx="13" fill="${main}"/>`,
  sofa: ([, main, dark, light]: Palette) =>
    `<path d="M38 152v18M162 152v18" stroke="${dark}" stroke-width="8" stroke-linecap="round"/><rect x="32" y="58" width="136" height="70" rx="20" fill="${main}"/><rect x="14" y="88" width="32" height="66" rx="16" fill="${main}"/><rect x="154" y="88" width="32" height="66" rx="16" fill="${main}"/><rect x="40" y="106" width="120" height="46" rx="10" fill="${dark}" opacity=".35"/><rect x="58" y="76" width="36" height="36" rx="8" fill="${light}" transform="rotate(-9 76 94)"/>`,
  vase: ([, main, dark, light]: Palette) =>
    `<path d="M100 92C98 58 84 42 72 24M100 92c2-32 12-48 26-62M100 92V20" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="70" cy="22" r="13" fill="${light}"/><circle cx="128" cy="28" r="13" fill="${light}"/><circle cx="100" cy="15" r="13" fill="${light}"/><path d="M84 88h32c0 18 28 28 28 58 0 26-18 40-44 40s-44-14-44-40c0-30 28-40 28-58z" fill="${main}"/>`,
  mug: ([, main, dark, light]: Palette) =>
    `<path d="M136 84h14a24 24 0 0 1 0 50h-14" stroke="${main}" stroke-width="12" fill="none"/><path d="M46 62h94v72a32 32 0 0 1-32 32H78a32 32 0 0 1-32-32z" fill="${main}"/><path d="M46 96h94v18H46z" fill="${light}" opacity=".7"/><path d="M78 46c-8-10 8-16 0-28M106 46c-8-10 8-16 0-28" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".5"/>`,
  plant: ([, main, dark, light]: Palette) =>
    `<g fill="${dark}"><path d="M100 122C62 112 44 84 46 50c34 6 54 32 54 72z"/><path d="M100 122c38-10 56-38 54-72-34 6-54 32-54 72z"/><path d="M100 122C80 90 82 46 100 16c18 30 20 74 0 106z" opacity=".8"/></g><path d="M62 118h76l-10 66H72z" fill="${main}"/><path d="M58 112h84v16H58z" fill="${light}" opacity=".75"/>`,
  clock: ([, main, dark, light]: Palette) =>
    `<circle cx="100" cy="100" r="78" fill="${main}"/><circle cx="100" cy="100" r="62" fill="${light}"/><path d="M100 100V58M100 100l28 18" stroke="${dark}" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="100" r="7" fill="${dark}"/>`,
  bowl: ([, main, dark, light]: Palette) =>
    `<circle cx="78" cy="86" r="22" fill="${dark}"/><circle cx="118" cy="82" r="24" fill="${light}"/><path d="M24 96h152c0 42-32 70-76 70S24 138 24 96z" fill="${main}"/><rect x="72" y="162" width="56" height="12" rx="6" fill="${dark}"/>`,
}

type Drawing = keyof typeof drawings

export type Category = 'Lighting' | 'Seating' | 'Table' | 'Decor'

const kinds: Array<{ drawing: Drawing; category: Category; noun: string; from: number }> = [
  { drawing: 'lamp', category: 'Lighting', noun: 'table lamp', from: 79 },
  { drawing: 'chair', category: 'Seating', noun: 'lounge chair', from: 249 },
  { drawing: 'vase', category: 'Decor', noun: 'vase', from: 34 },
  { drawing: 'mug', category: 'Table', noun: 'mug', from: 14 },
  { drawing: 'sofa', category: 'Seating', noun: 'sofa', from: 890 },
  { drawing: 'plant', category: 'Decor', noun: 'planter', from: 29 },
  { drawing: 'pendant', category: 'Lighting', noun: 'pendant light', from: 119 },
  { drawing: 'bowl', category: 'Table', noun: 'fruit bowl', from: 39 },
  { drawing: 'stool', category: 'Seating', noun: 'stool', from: 89 },
  { drawing: 'clock', category: 'Decor', noun: 'wall clock', from: 59 },
]
const series = ['Alma', 'Birk', 'Cove', 'Dune', 'Elio', 'Fjord', 'Gala', 'Holm', 'Isla', 'Juno']
const texts = [
  'Made in small batches by a family workshop. Every piece turns out slightly different.',
  'A quiet shape for busy rooms, finished by hand and easy to repair.',
  'Solid, simple and made to be passed on. Spare parts stay available for ten years.',
]
const ratios = [4 / 5, 1, 3 / 4, 5 / 4, 2 / 3, 1, 4 / 3]

export interface Product {
  id: string
  name: string
  category: Category
  price: number
  text: string
  image: string
  /** Width divided by height of the image. */
  ratio: number
}

export const products: Product[] = Array.from({ length: 120 }, (_, i) => {
  const kind = at(kinds, i)
  const round = Math.floor(i / kinds.length)
  const palette = at(palettes, i * 3 + round)
  // Wide furniture never sits in a narrow picture.
  const ratio = kind.drawing === 'sofa' ? 4 / 3 : at(ratios, i * 5 + round)
  const width = Math.round(Math.max(1, ratio) * 260)
  const height = Math.round(width / ratio)
  return {
    id: `p${String(i + 1).padStart(3, '0')}`,
    name: `${at(series, i * 7 + round)} ${kind.noun}`,
    category: kind.category,
    price: kind.from + ((i * 37) % 9) * Math.ceil(kind.from / 25),
    text: at(texts, i),
    ratio,
    image: uri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${palette[0]}"/><g transform="translate(${(width - 200) / 2} ${(height - 200) / 2})">${drawings[kind.drawing](palette)}</g></svg>`,
    ),
  }
})

export interface Print {
  id: string
  title: string
  artist: string
  width: number
  height: number
  image: string
}

/** Compositions on a 300-unit wide sheet of height `h`; `n` varies them. */
const compositions: Array<(p: Palette, h: number, n: number) => string> = [
  ([, main, dark, light], h, n) =>
    `<circle cx="${90 + (n % 4) * 40}" cy="${h * 0.34}" r="62" fill="${main}"/><path d="M0 ${h * 0.62}Q80 ${h * 0.46} 160 ${h * 0.62}T300 ${h * 0.58}V${h}H0z" fill="${light}"/><path d="M0 ${h * 0.76}Q90 ${h * 0.6} 180 ${h * 0.77}T300 ${h * 0.72}V${h}H0z" fill="${dark}"/>`,
  ([, main, dark, light], h, n) => {
    const colors = [main, dark, light]
    let out = ''
    for (let y = 0; y * 75 < h; y++)
      for (let x = 0; x < 4; x++) {
        const turn = ((x * 3 + y * 5 + n) % 4) * 90
        out += `<path d="M0 0h75a75 75 0 0 1-75 75z" fill="${at(colors, x + y * 2 + n)}" transform="translate(${x * 75} ${y * 75}) rotate(${turn} 37.5 37.5)"/>`
      }
    return out
  },
  ([, main, dark, light], h, n) =>
    [130, 104, 78, 52, 26]
      .map(
        (r, i) =>
          `<circle cx="150" cy="${h * (0.4 + (n % 3) * 0.1)}" r="${r}" fill="${at([main, light, dark], i)}"/>`,
      )
      .join(''),
  ([, main, dark, light], h, n) =>
    Array.from(
      { length: 7 },
      (_, i) =>
        `<rect x="${18 + i * 39}" y="${h * (0.12 + ((i * 3 + n) % 5) * 0.09)}" width="28" height="${h * 0.42}" rx="14" fill="${at([main, dark, light], i + n)}"/>`,
    ).join(''),
  ([, main, dark, light], h, n) =>
    `<rect x="36" y="${h * 0.12}" width="150" height="${h * 0.5}" fill="${main}"/><rect x="118" y="${h * 0.38}" width="146" height="${h * 0.48}" fill="${dark}" opacity=".88"/><circle cx="${n % 2 ? 214 : 96}" cy="${h * 0.38}" r="46" fill="${light}"/>`,
]
const titles = ['Low sun', 'Quarter turns', 'Echo', 'Reeds', 'Two rooms']
const artists = ['M. Aalto', 'R. Okafor', 'L. Brandt', 'S. Ishii']
const heights = [400, 300, 450, 225, 375, 420]

export const prints: Print[] = Array.from({ length: 60 }, (_, i) => {
  const height = at(heights, i * 5 + Math.floor(i / 6))
  const palette = at(palettes, i * 2 + Math.floor(i / 7))
  const round = Math.floor(i / compositions.length)
  return {
    id: `print-${i + 1}`,
    title: `${at(titles, i)} no. ${round + 1}`,
    artist: at(artists, i + round),
    width: 300,
    height,
    image: uri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 ${height}" width="1200" height="${height * 4}"><rect width="300" height="${height}" fill="${palette[0]}"/>${at(compositions, i)(palette, height, i + round)}</svg>`,
    ),
  }
})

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
    image: uri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 64" width="${width}" height="64" fill="#3b3833">${at(marks, i)}<text x="52" y="43" font-family="${font}" font-size="32" font-weight="${i % 3 ? 700 : 400}" textLength="${text}" lengthAdjust="spacingAndGlyphs">${name.replace('&', '&amp;')}</text></svg>`,
    ),
  }
})
