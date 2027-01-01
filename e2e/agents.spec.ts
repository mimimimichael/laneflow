import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const root = join(import.meta.dirname, '..')

test.describe('docs for agents', () => {
  test('every page links a Markdown version without demos or navigation', async ({
    page,
    request,
  }) => {
    await page.goto('drift/')
    const href = await page
      .locator('link[rel="alternate"][type="text/markdown"]')
      .getAttribute('href')
    expect(href).toBe('/laneflow/drift/index.md')
    const response = await request.get(href as string)
    expect(response.ok()).toBe(true)
    const markdown = await response.text()
    expect(markdown.startsWith('# Drift\n')).toBe(true)
    expect(markdown).toContain('## Turning it on')
    expect(markdown).toContain('```tsx\n<LaneFlow')
    // Code blocks may show <script>, as in Vue examples; the prose may not.
    const prose = markdown.replace(/```[\s\S]*?```/g, '')
    expect(prose).not.toContain('<script')
    expect(markdown).not.toContain('Signage flow with lanes drifting')
    expect(markdown).not.toContain('Skip to content')
  })

  test('keeps option tables as Markdown tables', async ({ request }) => {
    const markdown = await (await request.get('react/api/index.md')).text()
    expect(markdown).toMatch(/\| Prop \| Type \| Default \| Description \|/)
    expect(markdown).toContain('| `getAspectRatio` (required) |')
  })

  test('llms.txt links every page and the bundles', async ({ request }) => {
    const text = await (await request.get('llms.txt')).text()
    expect(text.startsWith('# laneflow\n\n> ')).toBe(true)
    const links = [...text.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((match) => match[1] as string)
    for (const path of [
      'js/guide/index.md',
      'react/api/index.md',
      'vue/index.md',
      'svelte/index.md',
      'web-component/guide/index.md',
      'drift/index.md',
    ]) {
      expect(links).toContain(`https://mimimimichael.github.io/laneflow/${path}`)
    }
    for (const file of [
      'llms-full.txt',
      'llms-js.txt',
      'llms-react.txt',
      'llms-vue.txt',
      'llms-svelte.txt',
      'llms-web-component.txt',
    ]) {
      expect(links).toContain(`https://mimimimichael.github.io/laneflow/${file}`)
      expect((await request.get(file)).ok()).toBe(true)
    }
    // Every linked page exists.
    for (const link of links.filter((url) => url.endsWith('.md'))) {
      const path = link.replace('https://mimimimichael.github.io/laneflow/', '')
      expect((await request.get(path)).ok(), path).toBe(true)
    }
  })

  test('framework bundles hold only their framework’s code', async ({ request }) => {
    const vue = await (await request.get('llms-vue.txt')).text()
    expect(vue).toContain('# Vue guide')
    expect(vue).toContain('```vue')
    expect(vue).not.toContain('# React guide')
    expect(vue).not.toContain('**React:**')
    expect(vue).not.toContain('flow.current?.pause()')
    const svelte = await (await request.get('llms-svelte.txt')).text()
    expect(svelte).toContain('# Svelte guide')
    expect(svelte).toContain('```svelte')
    expect(svelte).not.toContain('# React guide')
    expect(svelte).not.toContain('**React:**')
    expect(svelte).not.toContain('flow.current?.pause()')
    expect(svelte).not.toContain('flow.value?.pause()')
  })

  test('packed packages contain AGENTS.md and their docs', () => {
    execFileSync('node', ['scripts/package-docs.mjs'], { cwd: root })
    const out = mkdtempSync(join(tmpdir(), 'laneflow-pack-'))
    for (const [dir, track] of [
      ['packages/core', 'js-guide.md'],
      ['packages/react', 'react-guide.md'],
      ['packages/vue', 'vue-guide.md'],
      ['packages/svelte', 'svelte-guide.md'],
    ] as const) {
      const listing = JSON.parse(
        execFileSync('npm', ['pack', '--dry-run', '--json', '--pack-destination', out], {
          cwd: join(root, dir),
          encoding: 'utf8',
        }),
      ) as Array<{ files: Array<{ path: string }> }>
      const files = listing[0]?.files.map((file) => file.path) ?? []
      expect(files).toContain('AGENTS.md')
      expect(files).toContain('README.md')
      expect(files).toContain('docs/index.md')
      expect(files).toContain(`docs/${track}`)
      expect(files).toContain('docs/concepts.md')
      const readme = readFileSync(join(root, dir, 'README.md'), 'utf8')
      expect(readme).toContain(`npm install @laneflow/${dir.split('/')[1]}`)
      // Every file AGENTS.md names exists.
      const agents = readFileSync(join(root, dir, 'AGENTS.md'), 'utf8')
      for (const [, name] of agents.matchAll(/`(docs\/[\w-]+\.md)`/g)) {
        expect(existsSync(join(root, dir, name as string)), name).toBe(true)
      }
    }
  })
})
