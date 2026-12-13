import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// Locally, run only the browsers that are installed (e.g. LANEFLOW_BROWSERS=chromium).
// CI runs all three engines.
const browsers = (process.env.LANEFLOW_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean) as Array<'chromium' | 'firefox' | 'webkit'>

const executablePath = process.env.LANEFLOW_CHROMIUM_PATH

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
          ],
          exclude: ['packages/*/src/**/*.browser.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'browser',
          include: ['packages/*/src/**/*.browser.test.{ts,tsx}'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(executablePath ? { launchOptions: { executablePath } } : {}),
            instances: browsers.map((browser) => ({ browser })),
          },
        },
      },
    ],
  },
})
