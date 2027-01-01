import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { options, spell } from '../docs/src/data/options.ts'

const root = join(import.meta.dirname, '..')
const pages = join(root, 'docs/src/content/docs')
const tracks = {
  js: 'js',
  react: 'react',
  vue: 'vue',
  svelte: 'svelte',
  'web-component': 'element',
} as const

const headings = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/^## (.+)$/gm)].map((match) => match[1] as string)

describe('framework tracks', () => {
  it('give every guide the same sections in the same order', () => {
    const outlines = Object.keys(tracks).map((track) => headings(join(pages, track, 'guide.mdx')))
    const [first, ...rest] = outlines.map((outline) => outline.slice(0, -1))
    expect(first?.length).toBeGreaterThan(10)
    for (const outline of rest) expect(outline).toEqual(first)
    for (const outline of outlines) expect(outline.at(-1)).toMatch(/^Specific to /)
  })

  it('have a quick start, a guide and an API reference each', () => {
    for (const track of Object.keys(tracks)) {
      expect(readdirSync(join(pages, track)).sort()).toEqual(['api.mdx', 'guide.mdx', 'index.mdx'])
    }
  })

  it('render the whole option catalog in every API reference', () => {
    for (const [track, framework] of Object.entries(tracks)) {
      const api = readFileSync(join(pages, track, 'api.mdx'), 'utf8')
      expect(api).toContain(`<OptionTable framework="${framework}" />`)
    }
    // Spelled names stay unique per framework, so no row hides another.
    for (const framework of Object.values(tracks)) {
      const names = Object.keys(options).map((name) => spell(name, framework))
      expect(new Set(names).size).toBe(names.length)
    }
  })
})

describe('snippets', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
    )
  const used = [
    ...files(pages).map((file) => readFileSync(file, 'utf8')),
    readFileSync(join(root, 'README.md'), 'utf8'),
  ].join('\n')

  it('are all used by a docs page or the README, so every checked example is shown', () => {
    const snippets = files(join(root, 'docs/src/snippets')).filter(
      (file) => !file.endsWith('.test.ts'),
    )
    expect(snippets.length).toBeGreaterThan(15)
    for (const snippet of snippets) {
      const path = relative(join(root, 'docs/src'), snippet)
      const quoted = used.includes(path) || used.includes(relative(root, snippet))
      expect(quoted, `${path} is not used`).toBe(true)
    }
  })
})
