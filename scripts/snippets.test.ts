import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')

/** Code blocks marked with `<!-- snippet: path -->` must equal the snippet file, which is type-checked. */
const docs = [
  'README.md',
  'CONTRIBUTING.md',
  'packages/core/README.md',
  'packages/react/README.md',
  'packages/vue/README.md',
  'packages/svelte/README.md',
]
for (const doc of docs) {
  const text = readFileSync(join(root, doc), 'utf8')
  const quotes = [...text.matchAll(/<!-- snippet: (\S+) -->\n```\w*\n([\s\S]*?)```/g)]
  for (const [, path, code] of quotes) {
    it(`${doc} quotes ${path} as it is`, () => {
      expect(code).toBe(readFileSync(join(root, path as string), 'utf8'))
    })
  }
  if (doc === 'README.md') {
    it('README.md quotes at least one snippet', () => {
      expect(quotes.length).toBeGreaterThan(0)
    })
  }
}
