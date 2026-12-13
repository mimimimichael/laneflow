import { defineConfig, devices } from '@playwright/test'

// Locally, run only the browsers that are installed (e.g. LANEFLOW_BROWSERS=chromium).
const browsers = (process.env.LANEFLOW_BROWSERS ?? 'chromium,firefox,webkit').split(',')
const executablePath = process.env.LANEFLOW_CHROMIUM_PATH

const all = [
  {
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      ...(executablePath ? { launchOptions: { executablePath } } : {}),
    },
  },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
]

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4321/laneflow/',
    trace: 'off',
  },
  projects: all.filter((project) => browsers.includes(project.name)),
  webServer: {
    command: 'pnpm --filter docs preview --port 4321 --ignore-lock',
    url: 'http://localhost:4321/laneflow/',
    reuseExistingServer: !process.env.CI,
  },
})
