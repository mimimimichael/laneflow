import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')
const core = JSON.parse(readFileSync(join(root, 'packages/core/package.json'), 'utf8')) as {
  exports: Record<string, unknown>
}
/** Public entry points of `laneflow`, such as `laneflow` and `laneflow/server`. */
const publicEntries = Object.keys(core.exports)
  .filter((path) => path !== './package.json')
  .map((path) => (path === '.' ? 'laneflow' : `laneflow/${path.slice(2)}`))

const bindings = readdirSync(join(root, 'packages'))
  .filter((name) => name !== 'core')
  .map((name) => join(root, 'packages', name, 'src'))

it('bindings use only the public entry points of laneflow', () => {
  let checked = 0
  for (const dir of bindings) {
    for (const file of readdirSync(dir, { recursive: true }) as string[]) {
      if (!/\.(ts|tsx)$/.test(file) || /\.test\.tsx?$/.test(file)) continue
      const source = readFileSync(join(dir, file), 'utf8')
      for (const [, specifier] of source.matchAll(/from\s+'([^']+)'/g)) {
        if (specifier?.startsWith('laneflow') || specifier?.includes('core/')) {
          expect(publicEntries, `${file} imports ${specifier}`).toContain(specifier)
          checked++
        }
      }
    }
  }
  expect(checked).toBeGreaterThan(0)
})

it('the custom element inside laneflow uses only its public root entry', () => {
  const dir = join(root, 'packages/core/src/element')
  let checked = 0
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue
    const source = readFileSync(join(dir, file), 'utf8')
    for (const [, specifier] of source.matchAll(/from\s+'([^']+)'/g)) {
      expect(specifier, `${file} imports ${specifier}`).toBe('../index.ts')
      checked++
    }
  }
  expect(checked).toBeGreaterThan(0)
})
