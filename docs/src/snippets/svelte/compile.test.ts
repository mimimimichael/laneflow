import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'

/** Svelte examples in the docs compile, without errors or warnings. */
const dir = import.meta.dirname
describe('Svelte docs examples', () => {
  const files = (readdirSync(dir, { recursive: true }) as string[])
    .filter((file) => file.endsWith('.svelte'))
    .sort()
  it('finds the examples', () => {
    expect(files.length).toBeGreaterThanOrEqual(4)
  })
  for (const file of files) {
    it(`${file} compiles`, () => {
      const source = readFileSync(join(dir, file), 'utf8')
      const out = compile(source, { filename: file, generate: 'client', dev: true })
      expect(out.warnings).toEqual([])
      expect(source).toContain('@laneflow/svelte')
    })
  }
})
