// Astro integration: after the build, writes a Markdown mirror next to every
// page, links it from the page's head, and writes llms.txt, llms-full.txt and
// one bundle per framework.

import { readFile, writeFile } from 'node:fs/promises'
import { bundle, frameworks, llmsIndex, mirrorLink, pageToMarkdown } from './markdown.mjs'

/**
 * @typedef {{ label: string, slug?: string, items?: SidebarEntry[] }} SidebarEntry
 * @typedef {{ slug: string, section: string }} PageRef
 */

/** Every page in sidebar order, with the label of its top-level section. @param {SidebarEntry[]} sidebar @returns {PageRef[]} */
export function pagesOf(sidebar) {
  /** @type {PageRef[]} */
  const pages = []
  for (const entry of sidebar) {
    if (entry.slug !== undefined) pages.push({ slug: entry.slug, section: 'Start here' })
    for (const item of entry.items ?? []) {
      if (item.slug !== undefined) pages.push({ slug: item.slug, section: entry.label })
    }
  }
  return pages
}

/** Shared pages that every framework bundle includes. */
const SHARED_SECTIONS = new Set(['Start here', 'How it works'])

/**
 * The pages of one framework's bundle: concepts, its own track and the shared pages.
 * @param {PageRef[]} pages
 * @param {keyof typeof frameworks} framework
 */
export function frameworkPages(pages, framework) {
  const own = (/** @type {PageRef} */ page) =>
    page.slug === framework || page.slug.startsWith(`${framework}/`)
  // The migration guide is about react-lanelayout, so it belongs to React.
  const extra = (/** @type {PageRef} */ page) => framework === 'react' && page.slug === 'migration'
  const start = pages.filter((page) => page.section === 'Start here')
  return [
    ...start,
    ...pages.filter(own),
    ...pages.filter((page) => SHARED_SECTIONS.has(page.section) && !start.includes(page)),
    ...pages.filter(extra),
  ]
}

/** @param {string} slug */
const pathOf = (slug) => (slug === '' ? '' : `${slug}/`)

/**
 * @param {{ sidebar: SidebarEntry[] }} options
 * @returns {import('astro').AstroIntegration}
 */
export function agentDocs({ sidebar }) {
  let origin = ''
  let base = '/'
  return {
    name: 'laneflow-agent-docs',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`
        origin = new URL(base, config.site).href
      },
      'astro:build:done': async ({ dir, logger }) => {
        const refs = [{ slug: '', section: 'Start here' }, ...pagesOf(sidebar)]
        /** @type {Map<string, string>} */
        const html = new Map()
        for (const ref of refs) {
          const file = new URL(`${pathOf(ref.slug)}index.html`, dir)
          html.set(ref.slug, await readFile(file, 'utf8'))
        }

        /** @param {PageRef} ref @param {keyof typeof frameworks} [framework] */
        const convert = async (ref, framework) => ({
          path: pathOf(ref.slug),
          ...(await pageToMarkdown(html.get(ref.slug) ?? '', {
            url: new URL(pathOf(ref.slug), origin),
            origin,
            framework,
            link: mirrorLink,
          })),
        })

        const pages = await Promise.all(refs.map((ref) => convert(ref)))
        for (const [index, ref] of refs.entries()) {
          const path = pathOf(ref.slug)
          await writeFile(new URL(`${path}index.md`, dir), pages[index].markdown)
          const alternate = `<link rel="alternate" type="text/markdown" href="${base}${path}index.md">`
          await writeFile(
            new URL(`${path}index.html`, dir),
            (html.get(ref.slug) ?? '').replace('</head>', `${alternate}</head>`),
          )
        }

        const bundles = [
          { file: 'llms-full.txt', description: 'All pages in one file, with every framework.' },
          ...Object.entries(frameworks).map(([key, { title }]) => ({
            file: `llms-${key}.txt`,
            description: `Everything for ${title} in one file: concepts, the ${title} track and the shared pages, with ${title} examples only.`,
          })),
        ]
        const sections = [...new Set(refs.map((ref) => ref.section))].map((label) => ({
          label,
          pages: pages.filter((_, index) => refs[index].section === label),
        }))
        const home = pages[0]
        await writeFile(
          new URL('llms.txt', dir),
          llmsIndex({
            title: 'laneflow',
            summary: home.description,
            details:
              'laneflow places items with known aspect ratios into vertical or horizontal lanes, renders only what is near the viewport, loads more on demand, loops endlessly and lets lanes drift on their own. It has a plain JavaScript API (`@laneflow/core`), a custom element (`@laneflow/core/element`), and React (`@laneflow/react`), Vue (`@laneflow/vue`) and Svelte (`@laneflow/svelte`) bindings. Every page below is Markdown; the files under "Optional" bundle many pages into one.',
            origin,
            sections,
            bundles,
          }),
        )
        await writeFile(
          new URL('llms-full.txt', dir),
          bundle('# laneflow documentation', pages.slice(1), origin),
        )
        for (const [key, { title }] of Object.entries(frameworks)) {
          const framework = /** @type {keyof typeof frameworks} */ (key)
          const selected = frameworkPages(pagesOf(sidebar), framework)
          const converted = await Promise.all(selected.map((ref) => convert(ref, framework)))
          await writeFile(
            new URL(`llms-${key}.txt`, dir),
            bundle(`# laneflow documentation for ${title}`, converted, origin),
          )
        }
        logger.info(`Markdown for ${pages.length} pages, llms.txt and ${bundles.length} bundles`)
      },
    },
  }
}
