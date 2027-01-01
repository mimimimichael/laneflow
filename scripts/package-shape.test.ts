import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compile } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { packages } from '../docs/sidebar.mjs'

const root = join(import.meta.dirname, '..')

interface Manifest {
  name: string
  version: string
  type?: string
  sideEffects?: unknown
  files?: unknown
  license?: string
  homepage?: string
  bugs?: unknown
  repository?: { directory?: string }
  exports?: Record<string, string | Record<string, string>>
  publishConfig?: { access?: string }
  engines?: { node?: string }
  dependencies?: Record<string, string>
}

interface Packed {
  dir: string
  archive: string
  files: string[]
  manifest: Manifest
}

/** Runs the pnpm that started the tests, or the one on PATH. */
function pnpm(args: string[], cwd: string): string {
  const exec = process.env.npm_execpath
  if (exec && /\.[cm]?js$/.test(exec)) {
    return execFileSync(process.execPath, [exec, ...args], { cwd, encoding: 'utf8' })
  }
  return execFileSync(exec ?? 'pnpm', args, { cwd, encoding: 'utf8' })
}

/** Packs each package the way it is published, so workspace ranges are rewritten. */
function packAll(): Packed[] {
  const out = mkdtempSync(join(tmpdir(), 'laneflow-shape-'))
  return packages.map((name) => {
    const dir = `packages/${name}`
    pnpm(['pack', '--pack-destination', out], join(root, dir))
    const tarball = readdirSync(out).find(
      (file) => file.startsWith(`laneflow-${name}-`) && file.endsWith('.tgz'),
    )
    if (!tarball) throw new Error(`pnpm pack produced no tarball for ${dir}`)
    const archive = join(out, tarball)
    const files = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
      .split('\n')
      .map((line) => line.replace(/^package\//, ''))
      .filter((line) => line.length > 0 && !line.endsWith('/'))
    const manifest = JSON.parse(
      execFileSync('tar', ['-xOzf', archive, 'package/package.json'], { encoding: 'utf8' }),
    ) as Manifest
    return { dir, archive, files, manifest }
  })
}

const packed = packAll()

const targetsOf = (manifest: Manifest): string[] =>
  Object.values(manifest.exports ?? {}).flatMap((target) =>
    typeof target === 'string' ? [target] : Object.values(target),
  )

describe('package shape', () => {
  it('packs an ESM-only manifest', () => {
    for (const pkg of packed) {
      const { manifest } = pkg
      expect(manifest.type, pkg.dir).toBe('module')
      expect(manifest, pkg.dir).not.toHaveProperty('main')
      expect(manifest, pkg.dir).not.toHaveProperty('module')
      expect(manifest, pkg.dir).not.toHaveProperty('types')
      expect(manifest.sideEffects, pkg.dir).toBe(false)
      expect(Array.isArray(manifest.files), pkg.dir).toBe(true)
      expect(manifest.license, pkg.dir).toBe('MIT')
      expect(manifest.repository?.directory, pkg.dir).toBe(pkg.dir)
      expect(manifest.homepage, pkg.dir).toBeTruthy()
      expect(manifest.bugs, pkg.dir).toBeTruthy()
      expect(manifest.publishConfig?.access, pkg.dir).toBe('public')
      const node = manifest.engines?.node
      const match = /^>=(\d+)\.(\d+)\.\d+$/.exec(node ?? '')
      expect(match, `${pkg.dir} engines.node ${node}`).not.toBeNull()
      const major = Number(match?.[1])
      const minor = Number(match?.[2])
      expect(major > 22 || (major === 22 && minor >= 12), `${pkg.dir} engines.node ${node}`).toBe(
        true,
      )
      for (const [entry, target] of Object.entries(manifest.exports ?? {})) {
        if (typeof target === 'string') continue
        const conditions = Object.keys(target)
        expect(conditions[0], `${pkg.dir} ${entry} types first`).toBe('types')
        if (pkg.dir === 'packages/svelte') {
          // Svelte compiles the component from source: the `svelte` condition, no `default`.
          expect(conditions.at(-1), `${pkg.dir} ${entry} svelte last`).toBe('svelte')
          expect(conditions, `${pkg.dir} ${entry} no default`).not.toContain('default')
        } else {
          expect(conditions.at(-1), `${pkg.dir} ${entry} default last`).toBe('default')
        }
      }
    }
  })

  it('exports only targets that exist in the tarball', () => {
    for (const pkg of packed) {
      for (const target of targetsOf(pkg.manifest)) {
        expect(pkg.files, `${pkg.dir} exports ${target}`).toContain(target.replace(/^\.\//, ''))
      }
    }
  })

  it('packs only the intended files', () => {
    const always = ['AGENTS.md', 'README.md', 'LICENSE', 'package.json']
    for (const pkg of packed) {
      for (const file of pkg.files) {
        const allowed =
          file.startsWith('dist/') || file.startsWith('docs/') || always.includes(file)
        expect(allowed, `${pkg.dir} packs ${file}`).toBe(true)
      }
      for (const file of always) expect(pkg.files, `${pkg.dir} packs ${file}`).toContain(file)
      for (const target of targetsOf(pkg.manifest)) {
        expect(pkg.files, `${pkg.dir} packs ${target}`).toContain(target.replace(/^\.\//, ''))
      }
      expect(
        pkg.files.some((file) => file.startsWith('src/') || /\.test\./.test(file)),
        `${pkg.dir} packs no source or test files`,
      ).toBe(false)
      // In the checks job the docs are not built; the packed-docs test in e2e covers them.
      if (existsSync(join(root, pkg.dir, 'docs'))) {
        expect(pkg.files, `${pkg.dir} packs docs/index.md`).toContain('docs/index.md')
      }
    }
  })

  it('declares a caret range on @laneflow/core in the bindings', () => {
    const core = packed.find((pkg) => pkg.dir === 'packages/core')
    expect(core).toBeDefined()
    for (const pkg of packed.filter((item) => item.dir !== 'packages/core')) {
      const range = pkg.manifest.dependencies?.['@laneflow/core']
      expect(range, pkg.dir).toBe(`^${core?.manifest.version}`)
      expect(range, pkg.dir).toMatch(/^\^\d+\.\d+\.\d+$/)
    }
  })

  it('ships Svelte source that compiles and exports the component', () => {
    const svelte = packed.find((pkg) => pkg.dir === 'packages/svelte')
    expect(svelte).toBeDefined()
    const entry = svelte?.manifest.exports?.['.']
    expect(entry).toMatchObject({ types: './dist/types/index.d.ts', svelte: './dist/src/index.js' })
    expect(svelte?.manifest).toMatchObject({ peerDependencies: { svelte: '^5.0.0' } })
    const tarball = svelte?.archive ?? ''
    const source = execFileSync('tar', ['-xOzf', tarball, 'package/dist/src/LaneFlow.svelte'], {
      encoding: 'utf8',
    })
    const out = compile(source, { filename: 'LaneFlow.svelte', generate: 'client', dev: true })
    expect(out.warnings).toEqual([])
    expect(source).toContain("import Cell from './Cell.svelte'")
  })
})
