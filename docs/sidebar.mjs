/** The docs navigation, shared by Starlight and the Markdown outputs for agents. */

/** @param {string} base @param {string} label */
const track = (base, label) => ({
  label,
  items: [
    { label: 'Quick start', slug: base },
    { label: 'Guide', slug: `${base}/guide` },
    { label: 'API reference', slug: `${base}/api` },
  ],
})

export const sidebar = [
  { label: 'Concepts', slug: 'concepts' },
  track('js', 'Plain JavaScript'),
  track('react', 'React'),
  track('vue', 'Vue'),
  track('web-component', 'Web Component'),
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
    label: 'Guides',
    items: [
      { label: 'Migrating from react-lanelayout', slug: 'migration' },
      { label: 'Docs for AI agents', slug: 'agents' },
    ],
  },
]
