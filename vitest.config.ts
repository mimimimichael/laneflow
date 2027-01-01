import { svelte } from '@sveltejs/vite-plugin-svelte'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import type { BrowserCommandContext } from 'vitest/node'

// Locally, run only the browsers that are installed (e.g. LANEFLOW_BROWSERS=chromium).
// CI runs all three engines.
const browsers = (process.env.LANEFLOW_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean) as Array<'chromium' | 'firefox' | 'webkit'>

const executablePath = process.env.LANEFLOW_CHROMIUM_PATH

const browser = () => ({
  enabled: true,
  headless: true,
  provider: playwright(executablePath ? { launchOptions: { executablePath } } : {}),
  instances: browsers.map((name) => ({ browser: name })),
})

/**
 * Renders a Svelte component on the server, in Node, for the browser tests that
 * hydrate server markup: Svelte compiles components differently for the server
 * and the browser, so the browser test cannot render the server version itself.
 */
async function ssrRender(
  context: BrowserCommandContext,
  component: string,
  props: Record<string, unknown>,
): Promise<string> {
  const mod = (await context.project.vite.ssrLoadModule(component)) as { default: unknown }
  const { render } = (await context.project.vite.ssrLoadModule('svelte/server')) as {
    render: (component: unknown, options: { props: Record<string, unknown> }) => { body: string }
  }
  return render(mod.default, { props }).body
}

/** The React binding runs once per supported major; React 18 is installed under an alias. */
const react = (major: 18 | 19) => ({
  test: {
    name: `react${major}`,
    include: ['packages/react/src/**/*.browser.test.tsx'],
    browser: browser(),
  },
  resolve: {
    alias:
      major === 18
        ? [
            { find: /^react$/, replacement: 'react-18' },
            { find: /^react\/(.*)$/, replacement: 'react-18/$1' },
            { find: /^react-dom$/, replacement: 'react-dom-18' },
            { find: /^react-dom\/(.*)$/, replacement: 'react-dom-18/$1' },
          ]
        : [],
  },
})

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [svelte()],
        test: {
          name: 'unit',
          include: [
            'packages/*/src/**/*.test.ts',
            'packages/svelte/test/**/*.test.ts',
            'docs/src/snippets/**/*.test.ts',
            'scripts/**/*.test.ts',
            'docs/agents/**/*.test.ts',
          ],
          exclude: [
            'packages/*/src/**/*.browser.test.ts',
            'packages/svelte/test/**/*.browser.test.ts',
          ],
          environment: 'node',
        },
      },
      {
        plugins: [svelte()],
        test: {
          name: 'browser',
          include: [
            'packages/*/src/**/*.browser.test.ts',
            'packages/svelte/test/**/*.browser.test.ts',
          ],
          browser: {
            ...browser(),
            commands: {
              ssrRender: (
                context: BrowserCommandContext,
                component: string,
                props: Record<string, unknown>,
              ) => ssrRender(context, component, props),
            },
          },
        },
      },
      react(18),
      react(19),
    ],
  },
})
