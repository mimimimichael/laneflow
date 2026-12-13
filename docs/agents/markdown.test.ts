import { describe, expect, it } from 'vitest'
import { bundle, llmsIndex, mirrorLink, pageToMarkdown } from './markdown.mjs'

const origin = 'https://example.com/docs/'

/** A page shaped like Starlight's output, trimmed to what the converter reads. */
const page = (content: string) => `<!doctype html><html><head>
<meta name="description" content="What this page is about.">
<script>console.log('head')</script></head><body>
<nav><a href="/docs/elsewhere/">Navigation</a></nav>
<main><h1 id="_top">Drift</h1><div class="sl-markdown-content">${content}</div></main>
</body></html>`

const code = (language: string, lines: string[], title = '') =>
  `<div class="expressive-code"><link rel="stylesheet" href="x.css"><figure class="frame not-content"><figcaption class="header">${
    title ? `<span class="title">${title}</span>` : ''
  }</figcaption><pre data-language="${language}"><code>${lines
    .map((line) => `<div class="ec-line"><div class="code"><span>${line}</span></div></div>`)
    .join(
      '',
    )}</code></pre><div class="copy"><button data-code="x">Copy</button></div></figure></div>`

const tabs = `<starlight-tabs data-sync-key="framework"><div class="tablist-wrapper not-content"><ul role="tablist">
<li><a role="tab" href="#p0">JavaScript</a></li><li><a role="tab" href="#p1">React</a></li></ul></div>
<div id="p0" role="tabpanel">${code('js', ['flow.pause()'])}</div>
<div id="p1" role="tabpanel">${code('tsx', ['flow.current?.pause()'])}</div></starlight-tabs>`

const convert = (content: string, framework?: 'react') =>
  pageToMarkdown(page(content), {
    url: new URL('drift/', origin),
    origin,
    framework,
    link: mirrorLink,
  })

describe('pageToMarkdown', () => {
  it('keeps title, description, headings, code with its language and title, and tables', async () => {
    const { markdown, title, description } = await convert(
      `<div class="sl-heading-wrapper level-h2"><h2 id="setup">Setup</h2><a class="sl-anchor-link" href="#setup"><span class="sr-only">Section titled “Setup”</span></a></div>
<p>Use <code>drift</code>.</p>${code('ts', ['const a = 1', '', 'const b = 2'], 'screen.ts')}
<table><thead><tr><th>Option</th><th>Default</th></tr></thead><tbody><tr><td><code>speed</code></td><td>30</td></tr></tbody></table>`,
    )
    expect(title).toBe('Drift')
    expect(description).toBe('What this page is about.')
    expect(markdown).toBe(`# Drift

> What this page is about.

## Setup

Use \`drift\`.

_screen.ts_

\`\`\`ts
const a = 1

const b = 2
\`\`\`

| Option | Default |
| - | - |
| \`speed\` | 30 |
`)
  })

  it('leaves out demos, scripts, navigation and copy buttons', async () => {
    const { markdown } = await convert(
      `<p>Before.</p><laneflow-demo class="not-content"><div role="region" aria-label="Demo">Live</div></laneflow-demo><script>alert(1)</script><p>After.</p>`,
    )
    expect(markdown).toBe('# Drift\n\n> What this page is about.\n\nBefore.\n\nAfter.\n')
  })

  it('labels every tab, or keeps only the chosen framework', async () => {
    const all = await convert(tabs)
    expect(all.markdown).toContain('**JavaScript:**\n\n```js\nflow.pause()\n```')
    expect(all.markdown).toContain('**React:**\n\n```tsx\nflow.current?.pause()\n```')
    const react = await convert(tabs, 'react')
    expect(react.markdown).toContain('```tsx\nflow.current?.pause()\n```')
    expect(react.markdown).not.toContain('flow.pause()')
    expect(react.markdown).not.toContain('**React:**')
  })

  it('points links inside the docs to Markdown and keeps others absolute', async () => {
    const { markdown } = await convert(
      '<p><a href="../react/api/#drift-options">API</a>, <a href="../llms.txt">index</a>, <a href="https://w3.org/">W3C</a></p>',
    )
    expect(markdown).toContain('[API](https://example.com/docs/react/api/index.md#drift-options)')
    expect(markdown).toContain('[index](https://example.com/docs/llms.txt)')
    expect(markdown).toContain('[W3C](https://w3.org/)')
  })
})

describe('llms.txt', () => {
  it('follows the llms.txt format: title, summary, details, sections of links with notes', () => {
    const text = llmsIndex({
      title: 'laneflow',
      summary: 'Lanes.',
      details: 'More.',
      origin,
      sections: [
        {
          label: 'Start here',
          pages: [{ path: 'concepts/', title: 'Concepts', description: 'Words.', markdown: '' }],
        },
      ],
      bundles: [{ file: 'llms-full.txt', description: 'All pages.' }],
    })
    expect(text).toBe(`# laneflow

> Lanes.

More.

## Start here

- [Concepts](https://example.com/docs/concepts/index.md): Words.

## Optional

- [llms-full.txt](https://example.com/docs/llms-full.txt): All pages.
`)
  })

  it('bundles pages with their source address', () => {
    const text = bundle(
      '# All',
      [{ path: 'a/', title: 'A', description: '', markdown: '# A\n' }],
      origin,
    )
    expect(text).toBe('# All\n\n<!-- Source: https://example.com/docs/a/ -->\n\n# A\n')
  })
})
