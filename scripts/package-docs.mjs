// Copies the docs into the npm packages as Markdown, so agents find them in
// node_modules, offline and matching the installed version. Run after
// `pnpm docs:build`: `node scripts/package-docs.mjs`.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { frameworkPages, pagesOf } from '../docs/agents/integration.mjs'
import { mirrorLink, pageToMarkdown } from '../docs/agents/markdown.mjs'
import { sidebar } from '../docs/sidebar.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const ORIGIN = 'https://mimimimichael.github.io/laneflow/'

/**
 * @typedef {{ slug: string, section: string }} PageRef
 * @typedef {{ dir: string, name: string, framework?: 'react' | 'vue' | 'svelte', pages: PageRef[] }} Target
 */

/** Which pages each package carries. @returns {Target[]} */
export function targets() {
  const all = pagesOf(sidebar)
  const shared = all.filter(
    (page) => page.section === 'Start here' || page.section === 'How it works',
  )
  const track = (/** @type {string} */ base) =>
    all.filter((page) => page.slug === base || page.slug.startsWith(`${base}/`))
  return [
    {
      dir: 'packages/core',
      name: '@laneflow/core',
      // The core package serves plain JavaScript and the custom element, so it keeps every tab.
      pages: [shared[0], ...track('js'), ...track('web-component'), ...shared.slice(1)],
    },
    {
      dir: 'packages/react',
      name: '@laneflow/react',
      framework: 'react',
      pages: frameworkPages(all, 'react'),
    },
    {
      dir: 'packages/vue',
      name: '@laneflow/vue',
      framework: 'vue',
      pages: frameworkPages(all, 'vue'),
    },
    {
      dir: 'packages/svelte',
      name: '@laneflow/svelte',
      framework: 'svelte',
      pages: frameworkPages(all, 'svelte'),
    },
  ]
}

/** File name of a page inside a package's docs folder. @param {string} slug */
export const fileOf = (slug) => `${slug.replaceAll('/', '-')}.md`

/**
 * Writes `docs/` with one Markdown file per page and an index into each package.
 * @param {string} distDir The built docs.
 * @param {string} [outRoot] Where the packages live; the repository by default.
 */
export async function packageDocs(distDir, outRoot = root) {
  /** @type {Record<string, string[]>} */
  const written = {}
  for (const target of targets()) {
    const out = join(outRoot, target.dir, 'docs')
    await rm(out, { recursive: true, force: true })
    await mkdir(out, { recursive: true })
    const local = new Set(target.pages.map((page) => page.slug))
    /** Links to pages in the package stay local; the rest go to the website's Markdown. */
    const link = (/** @type {URL} */ url) => {
      const slug = url.pathname.slice(new URL(ORIGIN).pathname.length).replace(/\/$/, '')
      return local.has(slug) ? `./${fileOf(slug)}${url.hash}` : mirrorLink(url)
    }
    const index = [
      `# ${target.name} documentation`,
      '',
      `The laneflow docs for \`${target.name}\`, as Markdown. Generated from ${ORIGIN} for this version of the package.`,
      '',
    ]
    for (const ref of target.pages) {
      const html = await readFile(join(distDir, ref.slug, 'index.html'), 'utf8')
      const page = await pageToMarkdown(html, {
        url: new URL(`${ref.slug}/`, ORIGIN),
        origin: ORIGIN,
        framework: target.framework,
        link,
      })
      await writeFile(join(out, fileOf(ref.slug)), page.markdown)
      index.push(`- [${page.title}](./${fileOf(ref.slug)}): ${page.description}`)
    }
    await writeFile(join(out, 'index.md'), `${index.join('\n')}\n`)
    written[target.name] = ['index.md', ...target.pages.map((page) => fileOf(page.slug))]
  }
  return written
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const written = await packageDocs(join(root, 'docs/dist'))
  for (const [name, files] of Object.entries(written)) {
    console.log(`${name}: ${files.length} files in docs/`)
  }
}
