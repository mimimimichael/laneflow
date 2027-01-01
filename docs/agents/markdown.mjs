// Turns the built HTML pages of the docs into Markdown for AI agents:
// one mirror per page, llms.txt, llms-full.txt and one bundle per framework.
// Plain JavaScript with JSDoc, so the Astro config can import it unbuilt.

import { select, selectAll } from 'hast-util-select'
import { toString as textOf } from 'hast-util-to-string'
import rehypeParse from 'rehype-parse'
import rehypeRemark from 'rehype-remark'
import remarkGfm from 'remark-gfm'
import remarkStringify from 'remark-stringify'
import { unified } from 'unified'

/** @typedef {import('hast').Root} Root */
/** @typedef {import('hast').Element} Element */
/** @typedef {import('hast').ElementContent} ElementContent */

/** Frameworks with their own track, and the tab label each uses on shared pages. */
export const frameworks = {
  js: { label: 'JavaScript', title: 'Plain JavaScript' },
  react: { label: 'React', title: 'React' },
  vue: { label: 'Vue', title: 'Vue' },
  svelte: { label: 'Svelte', title: 'Svelte' },
  'web-component': { label: 'Web Component', title: 'Web Component' },
}

/**
 * @typedef {object} ConvertOptions
 * @property {URL} url The page's address, to resolve relative links.
 * @property {keyof typeof frameworks | undefined} [framework] Keep only this framework's tab of tabbed examples.
 * @property {((target: URL) => string) | undefined} [link] Rewrites links that stay inside the docs.
 * @property {string | undefined} [origin] Start of every address inside the docs, such as `https://example.com/docs/`.
 */

/**
 * @typedef {object} Page
 * @property {string} title
 * @property {string} description
 * @property {string} markdown The page as Markdown, starting with its title.
 */

/** @param {Element} node @param {string} name */
const hasClass = (node, name) => {
  const value = node.properties?.className
  return Array.isArray(value) && value.includes(name)
}

/**
 * Walks the tree and replaces elements: `fn` returns the replacement nodes,
 * or undefined to keep the element and walk into it.
 * @param {Root | Element} parent
 * @param {(node: Element) => ElementContent[] | undefined} fn
 */
function rewrite(parent, fn) {
  /** @type {ElementContent[]} */
  const next = []
  for (const child of /** @type {ElementContent[]} */ (parent.children)) {
    if (child.type !== 'element') {
      next.push(child)
      continue
    }
    const replacement = fn(child)
    if (replacement === undefined) {
      rewrite(child, fn)
      next.push(child)
    } else {
      next.push(...replacement)
    }
  }
  parent.children = next
}

/** @param {string} tagName @param {Record<string, unknown>} properties @param {ElementContent[]} children @returns {Element} */
const h = (tagName, properties, children) => ({ type: 'element', tagName, properties, children })
/** @param {string} value @returns {ElementContent} */
const text = (value) => ({ type: 'text', value })

/**
 * Expressive Code renders each line as its own element with highlighting spans:
 * read it back as plain code with its language and title.
 * @param {Element} node
 * @returns {ElementContent[]}
 */
function codeBlock(node) {
  const pre = select('pre', node)
  if (!pre) return []
  const lines = selectAll('.ec-line', pre).map((line) => textOf(line).replace(/\n+$/, ''))
  const language = String(pre.properties?.dataLanguage ?? '')
  const title = select('figcaption .title', node)
  /** @type {ElementContent[]} */
  const out = []
  if (title && textOf(title).trim())
    out.push(h('p', {}, [h('em', {}, [text(textOf(title).trim())])]))
  const className = language && language !== 'plaintext' ? [`language-${language}`] : []
  out.push(h('pre', {}, [h('code', { className }, [text(lines.join('\n'))])]))
  return out
}

/**
 * Starlight tabs: keep the chosen framework's panel, or every panel under a label.
 * @param {Element} node
 * @param {string | undefined} label
 * @returns {ElementContent[]}
 */
function tabs(node, label) {
  const labels = selectAll('[role="tab"]', node).map((tab) => textOf(tab).trim())
  const panels = selectAll('[role="tabpanel"]', node)
  if (label !== undefined) {
    const index = labels.indexOf(label)
    if (index >= 0) return panels[index].children
  }
  return panels.flatMap((panel, index) => [
    h('p', {}, [h('strong', {}, [text(`${labels[index]}:`)])]),
    ...panel.children,
  ])
}

/**
 * Converts one built docs page to Markdown.
 * @param {string} html
 * @param {ConvertOptions} options
 * @returns {Promise<Page>}
 */
export async function pageToMarkdown(html, options) {
  const tree = /** @type {Root} */ (unified().use(rehypeParse).parse(html))
  const title = textOf(select('h1', tree) ?? h('h1', {}, [])).trim()
  const description = String(select('meta[name="description"]', tree)?.properties?.content ?? '')
  const content = select('.sl-markdown-content', tree) ?? select('main', tree)
  if (!content) throw new Error(`No content in ${options.url}`)
  const label = options.framework ? frameworks[options.framework].label : undefined

  /** @param {Element} node @returns {ElementContent[] | undefined} */
  const clean = (node) => {
    if (['script', 'style', 'link', 'template', 'svg', 'button'].includes(node.tagName)) return []
    if (hasClass(node, 'expressive-code')) return codeBlock(node)
    if (node.tagName === 'starlight-tabs') {
      const wrapper = h('div', {}, tabs(node, label))
      rewrite(wrapper, clean)
      return wrapper.children
    }
    if (hasClass(node, 'card-grid')) {
      const cards = selectAll('.sl-link-card', node).map((card) => {
        const anchor = select('a', card)
        const description = textOf(select('.description', card) ?? h('span', {}, [])).trim()
        if (!anchor) return h('li', {}, [])
        const link = h('a', { href: anchor.properties?.href }, [text(textOf(anchor).trim())])
        return h('li', {}, description ? [link, text(`: ${description}`)] : [link])
      })
      return cards.length > 0 ? [h('ul', {}, cards)] : undefined
    }
    if (hasClass(node, 'sl-anchor-link') || hasClass(node, 'sr-only')) return []
    // Live demos and other interactive parts have no text form.
    if (hasClass(node, 'not-content')) return []
    return undefined
  }
  rewrite(content, clean)

  // Links inside the docs point to the Markdown, so agents stay in plain text.
  const origin = options.origin ?? new URL('/', options.url).href
  rewrite(content, (node) => {
    if (node.tagName !== 'a' || typeof node.properties?.href !== 'string') return undefined
    const target = new URL(node.properties.href, options.url)
    if (target.href.startsWith(origin) && options.link) {
      node.properties.href = options.link(target)
    } else {
      node.properties.href = target.href
    }
    return undefined
  })

  const processor = unified()
    .use(rehypeRemark)
    // Aligned table pipes cost agents tokens for nothing.
    .use(remarkGfm, { tablePipeAlign: false })
    .use(remarkStringify, { bullet: '-', fence: '`', fences: true, rule: '-', emphasis: '_' })
  const mdast = await processor.run({ type: 'root', children: content.children })
  const body = processor.stringify(/** @type {import('mdast').Root} */ (mdast))

  const lead = description ? `> ${description}\n\n` : ''
  return { title, description, markdown: `# ${title}\n\n${lead}${body.trim()}\n` }
}

/**
 * The address of a page's Markdown mirror.
 * @param {URL} target
 */
export function mirrorLink(target) {
  const path = target.pathname.endsWith('/') ? `${target.pathname}index.md` : target.pathname
  return `${target.origin}${path}${target.hash}`
}

/**
 * @typedef {object} Section
 * @property {string} label
 * @property {Array<{ path: string } & Page>} pages
 */

/**
 * llms.txt: the project, then every page as a link with its description, by section.
 * @param {{ title: string, summary: string, details: string, origin: string, sections: Section[], bundles: Array<{ file: string, description: string }> }} input
 */
export function llmsIndex({ title, summary, details, origin, sections, bundles }) {
  const lines = [`# ${title}`, '', `> ${summary}`, '', details, '']
  for (const section of sections) {
    lines.push(`## ${section.label}`, '')
    for (const page of section.pages) {
      const note = page.description ? `: ${page.description}` : ''
      lines.push(`- [${page.title}](${origin}${page.path}index.md)${note}`)
    }
    lines.push('')
  }
  lines.push('## Optional', '')
  for (const bundle of bundles)
    lines.push(`- [${bundle.file}](${origin}${bundle.file}): ${bundle.description}`)
  return `${lines.join('\n')}\n`
}

/**
 * Joins pages into one text file, each starting with its source address.
 * @param {string} heading
 * @param {Array<{ path: string } & Page>} pages
 * @param {string} origin
 */
export function bundle(heading, pages, origin) {
  const parts = pages.map((page) => `<!-- Source: ${origin}${page.path} -->\n\n${page.markdown}`)
  return `${heading}\n\n${parts.join('\n---\n\n')}`
}
