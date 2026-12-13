import react from '@astrojs/react'
import starlight from '@astrojs/starlight'
import vue from '@astrojs/vue'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://mimimimichael.github.io',
  base: '/laneflow',
  integrations: [
    starlight({
      title: 'laneflow',
      // Wrap long code lines: a horizontally scrolling code block is not reachable by keyboard.
      expressiveCode: { defaultProps: { wrap: true } },
      description: 'Endless, drifting, virtualized lanes for storefronts and screens.',
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/mimimimichael/laneflow' },
      ],
      sidebar: [
        {
          label: 'Start here',
          items: [
            { label: 'Concepts', slug: 'concepts' },
            { label: 'Layout', slug: 'layout' },
            { label: 'Looping', slug: 'looping' },
            { label: 'Rendering a flow', slug: 'runtime' },
            { label: 'Drift', slug: 'drift' },
            { label: 'Server rendering', slug: 'server-rendering' },
            { label: 'Accessibility', slug: 'accessibility' },
            { label: 'Impressions, scroll-to and debugging', slug: 'tools' },
            { label: 'Performance', slug: 'performance' },
          ],
        },
        {
          label: 'Frameworks',
          items: [
            { label: 'React', slug: 'react' },
            { label: 'Vue', slug: 'vue' },
            { label: 'Web Component', slug: 'web-component' },
          ],
        },
        {
          label: 'Guides',
          items: [{ label: 'Migrating from react-lanelayout', slug: 'migration' }],
        },
      ],
    }),
    react(),
    vue(),
  ],
})
