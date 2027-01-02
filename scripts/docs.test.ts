import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { frameworks, packages } from '../docs/sidebar.mjs'
import { demos } from '../docs/src/data/demos.ts'
import { options, spell } from '../docs/src/data/options.ts'
import { targets } from './package-readme.mjs'

const root = join(import.meta.dirname, '..')
const pages = join(root, 'docs/src/content/docs')

const headings = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/^## (.+)$/gm)].map((match) => match[1] as string)

const directories = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)

/** A docs page by slug, whether it is `.md` or `.mdx`. */
const pageFile = (slug: string): string => {
  for (const extension of ['.mdx', '.md']) {
    const file = join(pages, `${slug}${extension}`)
    if (existsSync(file)) return file
  }
  throw new Error(`docs page ${slug} is missing`)
}

/** The tab labels of every synced framework tab set on a page. */
const frameworkTabSets = (file: string): string[][] =>
  [...readFileSync(file, 'utf8').matchAll(/<Tabs syncKey="framework">([\s\S]*?)<\/Tabs>/g)].map(
    (match) =>
      [...(match[1] as string).matchAll(/<TabItem\b[^>]*\blabel="([^"]+)"/g)].map(
        (label) => label[1] as string,
      ),
  )

/** Component name of a demo: `product-details` becomes `ProductDetails`. */
const componentName = (slug: string): string =>
  slug
    .split('-')
    .map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`)
    .join('')

describe('framework registry', () => {
  it('lists every package and documentation track once', () => {
    // Every package except the core is a binding, and every binding is registered.
    const bindings = directories(join(root, 'packages')).filter((name) => name !== 'core')
    expect([...new Set(frameworks.map((framework) => framework.pkg))].sort()).toEqual(
      ['core', ...bindings].sort(),
    )
    // Every directory under the docs except the demos is a framework track.
    const tracks = directories(pages).filter((name) => name !== 'demos')
    expect(frameworks.map((framework) => framework.id).sort()).toEqual(tracks.sort())
    for (const framework of frameworks) {
      expect(
        existsSync(join(root, 'docs/src/snippets', framework.snippets)),
        `${framework.id}: snippets/${framework.snippets} is missing`,
      ).toBe(true)
      if (framework.component) {
        expect(
          existsSync(join(root, 'packages', framework.pkg, framework.component)),
          `${framework.id}: ${framework.component} is missing`,
        ).toBe(true)
      }
    }
    // The package README generator covers every package.
    expect(
      targets()
        .map((target) => target.dir.replace(/^packages\//, ''))
        .sort(),
    ).toEqual([...packages].sort())
  })
})

describe('framework tracks', () => {
  it('give every guide the same sections in the same order', () => {
    const outlines = frameworks.map(({ id }) => headings(join(pages, id, 'guide.mdx')))
    const [first, ...rest] = outlines.map((outline) => outline.slice(0, -1))
    expect(first?.length).toBeGreaterThan(10)
    for (const outline of rest) expect(outline).toEqual(first)
    for (const outline of outlines) expect(outline.at(-1)).toMatch(/^Specific to /)
  })

  it('have a quick start, a guide and an API reference each', () => {
    for (const { id } of frameworks) {
      expect(readdirSync(join(pages, id)).sort()).toEqual(['api.mdx', 'guide.mdx', 'index.mdx'])
    }
  })

  it('render the whole option catalog in every API reference', () => {
    for (const { id, framework } of frameworks) {
      const api = readFileSync(join(pages, id, 'api.mdx'), 'utf8')
      expect(api).toContain(`<OptionTable framework="${framework}" />`)
    }
    // Spelled names stay unique per framework, so no row hides another.
    for (const { framework } of frameworks) {
      const names = Object.keys(options).map((name) => spell(name, framework))
      expect(new Set(names).size).toBe(names.length)
    }
  })

  it('give every shared guide section a code example', () => {
    for (const { id } of frameworks) {
      const guide = readFileSync(join(pages, id, 'guide.mdx'), 'utf8')
      // The last section is framework-specific; every other section is shared.
      const sections = guide.split(/^## /m).slice(1, -1)
      expect(sections.length, `${id}: shared sections`).toBeGreaterThan(10)
      for (const section of sections) {
        const title = section.split('\n')[0]
        const example = /```/.test(section) || /<Code\b/.test(section) || /<Demo\b/.test(section)
        expect(example, `${id}: ${title} has no code example`).toBe(true)
      }
    }
  })
})

describe('framework choice on shared pages', () => {
  const labels = frameworks.map(({ tab }) => tab).sort()
  const shared = ['accessibility', 'layout', 'looping', 'drift', 'server-rendering', 'tools']

  it('lists every framework in each synced tab set on shared pages', () => {
    for (const slug of shared) {
      const sets = frameworkTabSets(pageFile(slug))
      expect(sets.length, `${slug} has no framework tabs`).toBeGreaterThan(0)
      for (const set of sets) expect([...set].sort(), slug).toEqual(labels)
    }
  })

  it('keeps framework-neutral pages free of framework tabs', () => {
    for (const slug of ['concepts', 'performance']) {
      expect(frameworkTabSets(pageFile(slug)), slug).toEqual([])
    }
  })
})

describe('framework demo snippets', () => {
  const filesOf = (slug: string, framework: (typeof frameworks)[number]): string[] => {
    if (framework.id === 'js' || framework.id === 'web-component')
      return [`${slug}.ts`, `${slug}.html`]
    if (framework.id === 'react') return [`${componentName(slug)}.tsx`]
    if (framework.id === 'vue') return [`${componentName(slug)}.vue`]
    return [`${componentName(slug)}.svelte`]
  }

  it('gives every demo a snippet in every framework, and shows each on its page', () => {
    for (const { slug } of demos) {
      const page = readFileSync(pageFile(`demos/${slug}`), 'utf8')
      for (const framework of frameworks) {
        for (const file of filesOf(slug, framework)) {
          const path = `docs/src/snippets/${framework.snippets}/demos/${file}`
          expect(existsSync(join(root, path)), `${framework.id}: ${slug} lacks ${path}`).toBe(true)
          expect(page, `${slug} does not show ${path}`).toContain(
            `snippets/${framework.snippets}/demos/${file}?raw`,
          )
        }
      }
      // The stylesheet is shared by every framework.
      expect(
        existsSync(join(root, `docs/src/snippets/js/demos/${slug}.css`)),
        `${slug} lacks its stylesheet`,
      ).toBe(true)
    }
  })

  it('shows only the chosen framework’s code on each demo page, without tabs', () => {
    for (const { slug } of demos) {
      const page = readFileSync(pageFile(`demos/${slug}`), 'utf8')
      expect(page, `${slug} uses framework tabs`).not.toContain('<Tabs syncKey="framework">')
      expect(page, `${slug} does not use FrameworkCode`).toContain('<FrameworkCode>')
      for (const framework of frameworks) {
        expect(page, `${slug} has no panel for ${framework.id}`).toContain(
          `<div slot="${framework.id}">`,
        )
      }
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
