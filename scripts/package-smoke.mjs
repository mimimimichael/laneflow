// Packs the packages and checks them as a consumer would: installs the tarballs
// into an empty project and imports and requires every public entry point on the
// current Node. `@laneflow/svelte` ships Svelte source that only a Svelte
// compiler can load, so it is checked by its manifest and files instead of
// being imported. Run `pnpm test:packages`. CI builds and packs on the
// repository Node, then runs the smoke test on every supported Node line with
// `--tarballs <dir>`; `--pack-only --tarballs <dir>` only packs.

import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packages } from '../docs/sidebar.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const PACKAGES = packages
/** Packages that ship plain JavaScript and can be imported by Node. */
const IMPORTABLE = packages.filter((name) => name !== 'svelte')

/** Named exports every public entry point must have. */
const EXPORTS = {
  '@laneflow/core': [
    'createLaneFlow',
    'createLayout',
    'computeLayout',
    'bpmToSpeed',
    'resolveLaneCount',
    'createPauseButton',
  ],
  '@laneflow/core/debug': ['attachDebugOverlay'],
  '@laneflow/core/server': ['renderServerLayout', 'renderToHtml'],
  '@laneflow/core/element': ['defineLaneFlow', 'LaneFlowElement'],
  '@laneflow/react': ['LaneFlow'],
  '@laneflow/vue': ['LaneFlow'],
}

const args = process.argv.slice(2)
const option = (name) => {
  const index = args.indexOf(name)
  return index === -1 ? undefined : args[index + 1]
}
const tarballDir = option('--tarballs')
const packOnly = args.includes('--pack-only')

/** Runs the pnpm that started the script, or the one on PATH. */
function pnpm(cwd, pnpmArgs) {
  const exec = process.env.npm_execpath
  if (exec && /\.[cm]?js$/.test(exec)) {
    return execFileSync(process.execPath, [exec, ...pnpmArgs], { cwd, encoding: 'utf8' })
  }
  return execFileSync(exec ?? 'pnpm', pnpmArgs, { cwd, encoding: 'utf8' })
}

function pack(dir) {
  mkdirSync(dir, { recursive: true })
  for (const name of PACKAGES) {
    pnpm(join(root, 'packages', name), ['pack', '--pack-destination', dir])
  }
  return dir
}

function tarballs(dir) {
  const files = readdirSync(dir).filter((file) => file.endsWith('.tgz'))
  return PACKAGES.map((name) => {
    const file = files.find((entry) => entry.startsWith(`laneflow-${name}-`))
    if (!file) throw new Error(`no tarball for @laneflow/${name} in ${dir}`)
    return join(dir, file)
  })
}

const packed = tarballDir ?? mkdtempSync(join(tmpdir(), 'laneflow-packs-'))
if (!tarballDir || packOnly) pack(packed)
if (packOnly) {
  console.log(`Packed ${tarballs(packed).length} packages into ${packed}`)
  process.exit(0)
}

const project = mkdtempSync(join(tmpdir(), 'laneflow-smoke-'))
writeFileSync(
  join(project, 'package.json'),
  `${JSON.stringify({ name: 'laneflow-smoke', private: true, type: 'module' }, null, 2)}\n`,
)
execFileSync(
  'npm',
  ['install', '--ignore-scripts', '--no-audit', '--no-fund', ...tarballs(packed)],
  { cwd: project, stdio: 'pipe', encoding: 'utf8' },
)

/** Reads an installed package manifest. */
const manifestOf = (name) =>
  JSON.parse(readFileSync(join(project, 'node_modules', '@laneflow', name, 'package.json'), 'utf8'))

const core = manifestOf('core')
for (const name of PACKAGES) {
  const manifest = manifestOf(name)
  if (!manifest.engines?.node) throw new Error(`@laneflow/${name} declares no engines.node`)
}
for (const name of ['react', 'vue', 'svelte']) {
  const range = manifestOf(name).dependencies?.['@laneflow/core']
  const expected = `^${core.version}`
  if (range !== expected) {
    throw new Error(`@laneflow/${name} depends on @laneflow/core ${range}, expected ${expected}`)
  }
}

/** The Svelte package ships `.svelte` source, which only a Svelte compiler loads. */
const svelte = manifestOf('svelte')
const svelteTarget = svelte.exports?.['.']
if (!svelteTarget || typeof svelteTarget === 'string') {
  throw new Error('@laneflow/svelte exports no conditions for "."')
}
if (!svelteTarget.types || !svelteTarget.svelte || 'default' in svelteTarget) {
  throw new Error('@laneflow/svelte must export types and svelte conditions, and no default')
}
for (const target of Object.values(svelteTarget)) {
  const file = join(project, 'node_modules', '@laneflow', 'svelte', target.replace(/^\.\//, ''))
  if (!existsSync(file)) throw new Error(`@laneflow/svelte exports ${target}, which is missing`)
}
if (!svelte.peerDependencies?.svelte?.startsWith('^5')) {
  throw new Error('@laneflow/svelte must declare a Svelte 5 peer dependency')
}

/** Public entry points of the installed packages, derived from their exports maps. */
const entries = {}
for (const name of IMPORTABLE) {
  const pkg = `@laneflow/${name}`
  for (const key of Object.keys(manifestOf(name).exports ?? {})) {
    if (key === './package.json') continue
    const specifier = key === '.' ? pkg : `${pkg}/${key.slice(2)}`
    if (!EXPORTS[specifier]) throw new Error(`no expected exports for ${specifier}`)
    entries[specifier] = EXPORTS[specifier]
  }
}
for (const specifier of Object.keys(EXPORTS)) {
  if (!entries[specifier]) throw new Error(`${specifier} is not exported by the installed packages`)
}

const checks = (load, label) => `const entries = ${JSON.stringify(entries, null, 2)}
for (const [specifier, names] of Object.entries(entries)) {
  const mod = ${load}
  for (const name of names) {
    if (!(name in mod)) throw new Error(\`\${specifier} has no export \${name}\`)
  }
}
console.log(\`\${Object.keys(entries).length} entry points checked with ${label}\`)
`
writeFileSync(join(project, 'check.mjs'), checks('await import(specifier)', 'import()'))
writeFileSync(join(project, 'check.cjs'), checks('require(specifier)', 'require()'))

for (const file of ['check.mjs', 'check.cjs']) {
  execFileSync(process.execPath, [join(project, file)], { cwd: project, stdio: 'inherit' })
}

rmSync(project, { recursive: true, force: true })
if (!tarballDir) rmSync(packed, { recursive: true, force: true })
console.log(`Package smoke test passed on Node ${process.version}`)
