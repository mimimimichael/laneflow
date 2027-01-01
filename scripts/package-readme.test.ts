import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { packageReadmes } from './package-readme.mjs'

const root = join(import.meta.dirname, '..')

describe('package READMEs', () => {
  const readmes = packageReadmes()

  it('generates every package README from the repository README', () => {
    for (const [file, markdown] of Object.entries(readmes)) {
      expect(readFileSync(join(root, file), 'utf8'), file).toBe(markdown)
    }
  })

  it('gives each package its own install command, quick start and links', () => {
    /** @type {Record<string, string[]>} */
    const expected = {
      'packages/core/README.md': [
        'docs/src/snippets/js/quick-start.ts',
        'docs/src/snippets/element/quick-start.ts',
      ],
      'packages/react/README.md': ['docs/src/snippets/react/quick-start.tsx'],
      'packages/vue/README.md': ['docs/src/snippets/vue/QuickStart.vue'],
      'packages/svelte/README.md': ['docs/src/snippets/svelte/QuickStart.svelte'],
    }
    for (const [file, snippets] of Object.entries(expected)) {
      const markdown = readmes[file] as string
      const name = file.split('/')[1] as string
      expect(markdown, `${file} installs its package`).toContain(`npm install @laneflow/${name}`)
      expect(markdown, `${file} links its npm page`).toContain(
        `https://www.npmjs.com/package/@laneflow/${name}`,
      )
      for (const snippet of snippets) {
        expect(markdown, `${file} shows ${snippet}`).toContain(`<!-- snippet: ${snippet} -->`)
      }
      expect(markdown, `${file} shows the hero`).toContain(
        'https://raw.githubusercontent.com/mimimimichael/laneflow/main/.github/assets/hero.svg',
      )
      // Links and images must work on npm, outside the repository.
      expect(markdown, `${file} has no relative links`).not.toMatch(/\]\((?!https?:)/)
      expect(markdown, `${file} has no relative images`).not.toContain('src=".github/')
    }
  })
})
