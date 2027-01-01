/** The docs navigation, shared by Starlight and the Markdown outputs for agents. */

/**
 * The framework tracks, in sidebar order. The first one is the default when a
 * reader has not picked a framework yet. `tab` is the label of the framework's
 * tab on shared pages (`<Tabs syncKey="framework">`).
 *
 * The same list is the registry the scripts and the agent docs read:
 * `framework` is the spelling in `docs/src/data/options.ts`, `pkg` the package
 * under `packages/`, `snippets` the folder under `docs/src/snippets/`, and
 * `component` the binding's entry source relative to its package.
 *
 * @typedef {{
 *   id: string
 *   label: string
 *   tab: string
 *   framework: 'js' | 'react' | 'vue' | 'svelte' | 'element'
 *   pkg: string
 *   snippets: string
 *   component?: string
 * }} FrameworkTrack
 */

/** @type {FrameworkTrack[]} */
export const frameworks = [
  {
    id: 'js',
    label: 'Plain JavaScript',
    tab: 'JavaScript',
    framework: 'js',
    pkg: 'core',
    snippets: 'js',
  },
  {
    id: 'react',
    label: 'React',
    tab: 'React',
    framework: 'react',
    pkg: 'react',
    snippets: 'react',
    component: 'src/LaneFlow.tsx',
  },
  {
    id: 'vue',
    label: 'Vue',
    tab: 'Vue',
    framework: 'vue',
    pkg: 'vue',
    snippets: 'vue',
    component: 'src/LaneFlow.ts',
  },
  {
    id: 'svelte',
    label: 'Svelte',
    tab: 'Svelte',
    framework: 'svelte',
    pkg: 'svelte',
    snippets: 'svelte',
    component: 'src/LaneFlow.svelte',
  },
  {
    id: 'web-component',
    label: 'Web Component',
    tab: 'Web Component',
    framework: 'element',
    pkg: 'core',
    snippets: 'element',
  },
]

/** The packages under `packages/`, derived from the framework tracks. */
export const packages = [...new Set(frameworks.map((framework) => framework.pkg))]

/** The framework whose track holds a page, or undefined for a shared page. @param {string} slug */
export function frameworkOfSlug(slug) {
  return frameworks.find(
    (framework) => slug === framework.id || slug.startsWith(`${framework.id}/`),
  )
}

/** @param {{ id: string, label: string }} framework */
const track = ({ id, label }) => ({
  label,
  items: [
    { label: 'Quick start', slug: id },
    { label: 'Guide', slug: `${id}/guide` },
    { label: 'API reference', slug: `${id}/api` },
  ],
})

export const sidebar = [
  { label: 'Concepts', slug: 'concepts' },
  ...frameworks.map(track),
  {
    label: 'How it works',
    items: [
      { label: 'Layout', slug: 'layout' },
      { label: 'Looping', slug: 'looping' },
      { label: 'Drift', slug: 'drift' },
      { label: 'Server rendering', slug: 'server-rendering' },
      { label: 'Accessibility', slug: 'accessibility' },
      { label: 'Impressions, scroll-to and debugging', slug: 'tools' },
      { label: 'Performance', slug: 'performance' },
    ],
  },
  {
    label: 'Demos',
    items: [
      { label: 'Overview', slug: 'demos' },
      { label: 'Product details on click', slug: 'demos/product-details' },
      { label: 'Filter and sort', slug: 'demos/filter-and-sort' },
      { label: 'Gallery with lightbox', slug: 'demos/gallery' },
      { label: 'Mixed feed', slug: 'demos/mixed-feed' },
      { label: 'Logo marquee', slug: 'demos/marquee' },
      { label: 'Shop window screen', slug: 'demos/shop-window' },
    ],
  },
  {
    label: 'Guides',
    items: [
      { label: 'Migrating from react-lanelayout', slug: 'migration' },
      { label: 'Docs for AI agents', slug: 'agents' },
    ],
  },
]
