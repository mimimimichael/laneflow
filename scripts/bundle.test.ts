import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

// Runs against the build output; CI builds before testing.
const dist = (file: string): string =>
  readFileSync(fileURLToPath(new URL(`../packages/core/dist/${file}`, import.meta.url)), 'utf8')

it('keeps the debug overlay out of the main entry point', () => {
  expect(dist('debug.js')).toContain('laneflowDebug')
  expect(dist('index.js')).not.toContain('laneflowDebug')
  expect(dist('index.js')).not.toContain('getContext')
})
