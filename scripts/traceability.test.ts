import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Every scenario in the specs maps to at least one test (design decision
 * D14 of the archived v1 change). openspec/traceability.json holds the mapping; this test keeps it
 * complete and checks that every referenced test exists. CI runs all
 * referenced tests, so a mapped scenario is a passing scenario.
 */
const root = join(import.meta.dirname, '..')
const map = JSON.parse(readFileSync(join(root, 'openspec/traceability.json'), 'utf8')) as Record<
  string,
  Record<string, string[]>
>
const scripts = Object.keys(
  (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: object }).scripts,
)

/** Spec folders: the main specs and the spec deltas of every active change. */
const changes = join(root, 'openspec/changes')
const specDirs = [
  join(root, 'openspec/specs'),
  ...readdirSync(changes)
    .filter((name) => name !== 'archive')
    .map((name) => join(changes, name, 'specs')),
].filter(existsSync)

const scenarios = new Map<string, Set<string>>()
for (const dir of specDirs) {
  for (const capability of readdirSync(dir)) {
    const file = join(dir, capability, 'spec.md')
    if (!existsSync(file)) continue
    const names = scenarios.get(capability) ?? new Set<string>()
    for (const [, name] of readFileSync(file, 'utf8').matchAll(/^#### Scenario: (.+)$/gm)) {
      names.add((name as string).trim())
    }
    scenarios.set(capability, names)
  }
}

describe('traceability', () => {
  it('finds the scenarios', () => {
    expect([...scenarios.values()].reduce((sum, names) => sum + names.size, 0)).toBeGreaterThan(50)
  })

  for (const [capability, names] of scenarios) {
    for (const name of names) {
      it(`${capability}: "${name}" is mapped to a test`, () => {
        const references = map[capability]?.[name] ?? []
        expect(references.length).toBeGreaterThan(0)
        for (const ref of references) {
          if (ref.startsWith('ci:')) {
            expect(scripts).toContain(ref.slice(3))
          } else {
            const [path, title] = ref.split(' :: ') as [string, string]
            expect(existsSync(join(root, path)), `${path} exists`).toBe(true)
            const source = readFileSync(join(root, path), 'utf8')
            expect(source.includes(title), `${path} has a test "${title}"`).toBe(true)
          }
        }
      })
    }
  }

  it('maps no scenario that the specs do not have', () => {
    const stale: string[] = []
    for (const [capability, entries] of Object.entries(map)) {
      if (capability.startsWith('$')) continue
      for (const name of Object.keys(entries)) {
        if (!scenarios.get(capability)?.has(name)) stale.push(`${capability}: ${name}`)
      }
    }
    expect(stale).toEqual([])
  })
})
