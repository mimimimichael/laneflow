import { defineConfig, devices } from '@playwright/test'

// Performance budgets are measured in Chromium only, with 4x CPU throttling
// (design decision D13). Tests run one at a time so they do not compete for the CPU.
const executablePath = process.env.LANEFLOW_CHROMIUM_PATH
// One id per run, so results from all workers end up in one file.
process.env.LANEFLOW_PERF_RUN ??= new Date().toISOString()

export default defineConfig({
  testDir: 'perf',
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  // Motion is measured up to five times, 30 seconds each.
  timeout: 300_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 800 },
    baseURL: 'http://localhost:4400/',
    trace: 'off',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: 'node perf/server.mjs',
    url: 'http://localhost:4400/perf/harness.html',
    reuseExistingServer: !process.env.CI,
  },
})
