import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { frameworks } from '../docs/sidebar.mjs'
import { elementMembers, handle, options } from '../docs/src/data/options.ts'
import {
  ATTRIBUTES,
  OPTION_KEYS,
  START_KEYS,
  VALUE_KEYS,
} from '../packages/core/src/element/options.ts'

const root = join(import.meta.dirname, '..')
const core = JSON.parse(readFileSync(join(root, 'packages/core/package.json'), 'utf8')) as {
  exports: Record<string, unknown>
}
/** Public entry points of `@laneflow/core`, such as `@laneflow/core` and `@laneflow/core/server`. */
const publicEntries = Object.keys(core.exports)
  .filter((path) => path !== './package.json')
  .map((path) => (path === '.' ? '@laneflow/core' : `@laneflow/core/${path.slice(2)}`))

const bindings = readdirSync(join(root, 'packages'))
  .filter((name) => name !== 'core')
  .map((name) => join(root, 'packages', name, 'src'))

const components = frameworks.flatMap(({ id, pkg, component }) =>
  component ? [{ id, pkg, file: join('packages', pkg, component) }] : [],
)

it('bindings use only the public entry points of laneflow', () => {
  let checked = 0
  for (const dir of bindings) {
    for (const file of readdirSync(dir, { recursive: true }) as string[]) {
      if (!/\.(ts|tsx|svelte)$/.test(file) || /\.test\.tsx?$/.test(file)) continue
      const source = readFileSync(join(dir, file), 'utf8')
      for (const [, specifier] of source.matchAll(/from\s+'([^']+)'/g)) {
        if (specifier?.startsWith('@laneflow/') || specifier?.includes('core/')) {
          expect(publicEntries, `${file} imports ${specifier}`).toContain(specifier)
          checked++
        }
      }
    }
  }
  expect(checked).toBeGreaterThan(0)
})

it('bindings pass every runtime option on', () => {
  // What a binding does itself instead of passing it on.
  const own = new Set(['render', 'release', 'hydrate'])
  for (const { file } of components) {
    const source = readFileSync(join(root, file), 'utf8')
    const start = source.slice(source.indexOf('createLaneFlow<'))
    // Svelte destructures props, so its options are written as shorthands before `render`.
    const passed = start.slice(0, start.indexOf('render:'))
    for (const name of Object.keys(options)) {
      if (own.has(name)) continue
      const on =
        start.includes(`p.${name}`) ||
        start.includes(`stable.${name}`) ||
        (file.endsWith('.svelte') && new RegExp(`[{,\\s]${name}[,\\s}]`).test(passed))
      expect(on, `${file}: ${name}`).toBe(true)
    }
    // Everything but the start-only and always-wrapped options also reaches `update`.
    const lists = source.match(/const (PLAIN|VALUE|OPTIONAL)_KEYS = \[[^\]]*\]/g)?.join() ?? ''
    for (const [name, { startOnly }] of Object.entries(options)) {
      if (own.has(name) || startOnly || ['getKey', 'getAspectRatio', 'onWarning'].includes(name))
        continue
      expect(lists, `${file}: later changes of ${name}`).toContain(`'${name}'`)
    }
  }
})

describe('the web component and the option catalog', () => {
  it('supports every option as a property', () => {
    const keys: readonly string[] = OPTION_KEYS
    for (const name of Object.keys(options)) {
      expect(keys, `the element lacks ${name}`).toContain(name)
    }
    expect([...keys].sort()).toEqual(Object.keys(options).sort())
  })

  it('accepts exactly the attributes of the catalog', () => {
    const catalog = Object.fromEntries(
      Object.entries(options)
        .filter(([, doc]) => doc.attribute)
        .map(([name, doc]) => [doc.attribute as string, name]),
    )
    const element = Object.fromEntries(
      Object.entries(ATTRIBUTES).map(([attribute, [name]]) => [attribute, name]),
    )
    expect(element).toEqual(catalog)
  })

  it('compares by value and starts with the same options', () => {
    const flagged = (flag: 'value' | 'startOnly') =>
      Object.entries(options)
        .filter(([, doc]) => doc[flag])
        .map(([name]) => name)
        .sort()
    expect([...VALUE_KEYS].sort(), 'value options').toEqual(flagged('value'))
    expect([...START_KEYS].sort(), 'start-only options').toEqual(flagged('startOnly'))
  })
})

it('bindings expose every handle member', () => {
  const members = Object.entries(handle)
    .filter(([, doc]) => !doc.jsOnly)
    .map(([name]) => name)

  // The element exposes the handle through its own members and its catalog.
  for (const name of members) {
    const elementName = name === 'scrollTo' ? 'scrollToItem' : name
    expect(Object.keys(elementMembers), `element: ${elementName}`).toContain(elementName)
  }

  for (const { id, pkg, component } of frameworks) {
    if (!component) continue
    const source = readFileSync(join(root, 'packages', pkg, component), 'utf8')
    const block = (start: string, end: string): string => {
      const from = source.indexOf(start)
      const to = from === -1 ? -1 : source.indexOf(end, from)
      return from === -1 || to === -1 ? '' : source.slice(from, to)
    }
    for (const name of members) {
      let exposed: boolean
      if (id === 'svelte') {
        exposed = new RegExp(
          `export\\s+(?:function|const|let|class)\\s+${name}\\b|export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`,
        ).test(source)
      } else if (id === 'react') {
        exposed = new RegExp(`\\b${name}\\b`).test(block('useImperativeHandle(', '\n  )'))
      } else if (id === 'vue') {
        exposed = new RegExp(`\\b${name}\\b`).test(block('expose(', 'satisfies LaneFlowExposed'))
      } else {
        // A new binding needs its own scan here.
        exposed = false
      }
      expect(exposed, `${id}: ${name}`).toBe(true)
    }
  }
})

it('the custom element inside laneflow uses only its public root entry', () => {
  const dir = join(root, 'packages/core/src/element')
  let checked = 0
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue
    const source = readFileSync(join(dir, file), 'utf8')
    for (const [, specifier] of source.matchAll(/from\s+'([^']+)'/g)) {
      // Sibling modules of the element folder are allowed; everything else is the public root.
      expect(specifier, `${file} imports ${specifier}`).toMatch(/^(\.\.\/index\.ts|\.\/)/)
      checked++
    }
  }
  expect(checked).toBeGreaterThan(0)
})
