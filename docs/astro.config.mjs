import react from '@astrojs/react'
import starlight from '@astrojs/starlight'
import svelte from '@astrojs/svelte'
import vue from '@astrojs/vue'
import { defineConfig } from 'astro/config'
import { agentDocs } from './agents/integration.mjs'
import { sidebar } from './sidebar.mjs'

export default defineConfig({
  site: 'https://mimimimichael.github.io',
  base: '/laneflow',
  // Pages that moved or were replaced.
  redirects: {
    '/runtime': '/laneflow/js/guide/',
    '/demos/hover-panels': '/laneflow/demos/product-details/',
  },
  vite: {
    // Starlight's tabs parse Markdown with satteri, whose native binding must be
    // loaded from node_modules, not from a bundled chunk.
    ssr: { external: ['satteri'] },
  },
  integrations: [
    starlight({
      title: 'laneflow',
      // Wrap long code lines: a horizontally scrolling code block is not reachable by keyboard.
      expressiveCode: { defaultProps: { wrap: true } },
      description: 'Endless, drifting, virtualized lanes for storefronts and screens.',
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/mimimimichael/laneflow' },
      ],
      sidebar,
      components: {
        Header: './src/components/Header.astro',
        Head: './src/components/Head.astro',
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
        Sidebar: './src/components/Sidebar.astro',
      },
      routeMiddleware: './src/route-data.ts',
    }),
    react(),
    vue(),
    svelte(),
    agentDocs({ sidebar }),
  ],
})
