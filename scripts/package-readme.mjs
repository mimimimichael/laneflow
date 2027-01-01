// Builds packages/*/README.md from the repository README, so the npm pages of
// the packages show the same introduction, quick start and links as the
// repository. Run `pnpm readme:package` after changing README.md or a
// quick-start snippet; a test fails while the committed files differ.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { frameworks, packages } from '../docs/sidebar.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const REPO = 'https://github.com/mimimimichael/laneflow'
const RAW = 'https://raw.githubusercontent.com/mimimimichael/laneflow/main'
const SITE = 'https://mimimimichael.github.io/laneflow/'

/**
 * @typedef {{
 *   dir: string
 *   name: string
 *   subtitle: string
 *   track: string
 *   size: string
 *   quickStarts: { title?: string, snippet: string, language: string }[]
 *   drift: string
 * }} Target
 */

/** The copy of each package README; the package and track names come from the registry. */
const copies = {
  core: {
    subtitle:
      'Plain JavaScript, the `<lane-flow>` custom element, server rendering and a debug overlay.',
    size: '15 kB',
    quickStarts: [
      { title: 'Plain JavaScript', snippet: 'docs/src/snippets/js/quick-start.ts', language: 'ts' },
      {
        title: 'Web component',
        snippet: 'docs/src/snippets/element/quick-start.ts',
        language: 'ts',
      },
    ],
    drift:
      '`loop: true` and `drift: { speed: 40, lanes: [1, -1] }`, or the same element properties',
  },
  react: {
    subtitle: 'The React component, for React 18 and 19.',
    size: '3 kB',
    quickStarts: [{ snippet: 'docs/src/snippets/react/quick-start.tsx', language: 'tsx' }],
    drift: '`loop` and `drift={{ speed: 40, lanes: [1, -1] }}`',
  },
  vue: {
    subtitle: 'The Vue component, for Vue 3.5 and later.',
    size: '3 kB',
    quickStarts: [{ snippet: 'docs/src/snippets/vue/QuickStart.vue', language: 'vue' }],
    drift: '`loop` and `:drift="{ speed: 40, lanes: [1, -1] }"`',
  },
  svelte: {
    subtitle: 'The Svelte component, for Svelte 5.',
    size: '3 kB',
    quickStarts: [{ snippet: 'docs/src/snippets/svelte/QuickStart.svelte', language: 'svelte' }],
    drift: '`loop` and `drift={{ speed: 40, lanes: [1, -1] }}`',
  },
}

/** @returns {Target[]} */
export const targets = () =>
  packages.map((pkg) => {
    const track = frameworks.find((framework) => framework.pkg === pkg)?.id
    const copy = copies[/** @type {keyof typeof copies} */ (pkg)]
    if (!track || !copy) throw new Error(`no README copy or track for packages/${pkg}`)
    return {
      dir: `packages/${pkg}`,
      name: `@laneflow/${pkg}`,
      track,
      ...copy,
    }
  })

/** Repository links that npm cannot resolve from a package README. */
const absolute = (/** @type {string} */ markdown) =>
  markdown
    .replaceAll('](packages/', `](${REPO}/tree/main/packages/`)
    .replaceAll('](LICENSE)', `](${REPO}/blob/main/LICENSE)`)
    .replaceAll('](CONTRIBUTING.md)', `](${REPO}/blob/main/CONTRIBUTING.md)`)

/**
 * @param {string} [repoRoot] The repository; the checkout by default.
 * @returns {Record<string, string>} File path relative to the repository root → Markdown.
 */
export function packageReadmes(repoRoot = root) {
  const readme = readFileSync(join(repoRoot, 'README.md'), 'utf8')
  const [preamble, ...parts] = readme.split(/^## /m)
  /** @type {Record<string, string>} */
  const sections = Object.fromEntries(
    parts.map((part) => {
      const [title, ...body] = part.split('\n')
      return [title.trim(), body.join('\n').trim()]
    }),
  )
  const intro = preamble.slice(preamble.lastIndexOf('</p>') + '</p>'.length).trim()
  /** @type {Record<string, string>} */
  const readmes = {}
  for (const target of targets()) {
    const { dir, name, subtitle, track, size, quickStarts, drift } = target
    const badges = `<p align="center">
  <a href="${REPO}/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mimimimichael/laneflow/ci.yml?branch=main&label=CI" alt="CI status"></a>
  <a href="https://www.npmjs.com/package/${name}"><img src="https://img.shields.io/npm/v/${name}?label=npm" alt="Version on npm"></a>
  <a href="${SITE}performance/"><img src="https://img.shields.io/badge/min%2Bgzip-%3C%20${encodeURIComponent(size)}-blue" alt="Less than ${size}, minified and gzipped"></a>
  <a href="${SITE}${track}/api/"><img src="https://img.shields.io/badge/types-included-blue" alt="TypeScript types included"></a>
  <a href="${REPO}/blob/main/LICENSE"><img src="https://img.shields.io/github/license/mimimimichael/laneflow" alt="MIT license"></a>
</p>`
    const header = `<p align="center">
  <a href="${SITE}demos/">
    <img src="${RAW}/.github/assets/hero.svg" width="100%" alt="Six lanes of product cards, drifting up and down in opposite directions">
  </a>
</p>

<h1 align="center">${name}</h1>

<p align="center">
  Endless, drifting, virtualized lanes for storefronts and screens.<br>
  ${subtitle}
</p>

${badges}

<p align="center">
  <b><a href="${SITE}${track}/">Documentation</a></b> ·
  <b><a href="${SITE}demos/">Live demos</a></b> ·
  <b><a href="${SITE}concepts/">Concepts</a></b>
</p>`
    const quickStart = [
      '## Quick start',
      '',
      'The flow fills its nearest positioned parent and scrolls inside it, so give that parent a height.',
      '',
      ...quickStarts.flatMap(({ title, snippet, language }) => [
        ...(title ? [`### ${title}`, ''] : []),
        `<!-- snippet: ${snippet} -->`,
        `\`\`\`${language}`,
        readFileSync(join(repoRoot, snippet), 'utf8').trimEnd(),
        '```',
        '',
      ]),
      `To let the lanes drift and loop, add ${drift}. [Drift](${SITE}drift/) explains the options.`,
    ].join('\n')
    const markdown = [
      header,
      intro,
      `## Install\n\n\`\`\`sh\nnpm install ${name}\n\`\`\``,
      quickStart,
      `## Features\n\n${absolute(sections.Features)}`,
      `## Demos\n\n${absolute(sections.Demos)}`,
      `## Documentation\n\n${absolute(sections.Documentation)}\n\nThe package carries its docs as Markdown in \`docs/\`, and \`AGENTS.md\` points coding agents to them.`,
      `## Packages\n\n${absolute(sections.Packages)}`,
      `## Status\n\n${absolute(sections.Status)}`,
      `## Contributing\n\n${absolute(sections.Contributing)}`,
      `## License\n\n${absolute(sections.License)}`,
    ].join('\n\n')
    readmes[`${dir}/README.md`] = `${markdown}\n`
  }
  return readmes
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const [file, markdown] of Object.entries(packageReadmes())) {
    writeFileSync(join(root, file), markdown)
    console.log(`${file}: ${markdown.length} characters`)
  }
}
