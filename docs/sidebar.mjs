/** The docs navigation, shared by Starlight and the Markdown outputs for agents. */

/**
 * The framework tracks, in sidebar order. The first one is the default when a
 * reader has not picked a framework yet. `tab` is the label of the framework's
 * tab on shared pages (`<Tabs syncKey="framework">`).
 */
export const frameworks = [
  { id: 'js', label: 'Plain JavaScript', tab: 'JavaScript' },
  { id: 'react', label: 'React', tab: 'React' },
  { id: 'vue', label: 'Vue', tab: 'Vue' },
  { id: 'svelte', label: 'Svelte', tab: 'Svelte' },
  { id: 'web-component', label: 'Web Component', tab: 'Web Component' },
]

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
