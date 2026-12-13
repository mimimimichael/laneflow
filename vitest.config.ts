import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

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
        test: {
          name: 'unit',
          include: [
            'packages/*/src/**/*.test.ts',
            'docs/src/snippets/**/*.test.ts',
            'scripts/**/*.test.ts',
            'docs/agents/**/*.test.ts',
          ],
          exclude: ['packages/*/src/**/*.browser.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'browser',
          include: ['packages/*/src/**/*.browser.test.ts'],
          browser: browser(),
        },
      },
      react(18),
      react(19),
    ],
  },
})
