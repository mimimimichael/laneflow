// Compiles the built Svelte source into a plain JavaScript entry for size-limit,
// so the binding budget measures what the browser runs, without Svelte and the
// laneflow core. Run after `svelte-package` (part of `pnpm build`).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from 'svelte/compiler'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, '.size')
mkdirSync(out, { recursive: true })

/** @param {string} name */
const compileFile = (name) =>
  compile(readFileSync(join(root, 'dist/src', name), 'utf8'), {
    filename: name,
    generate: 'client',
    dev: false,
  }).js.code

writeFileSync(join(out, 'Cell.js'), compileFile('Cell.svelte'))
writeFileSync(
  join(out, 'LaneFlow.js'),
  compileFile('LaneFlow.svelte').replaceAll("'./Cell.svelte'", "'./Cell.js'"),
)
writeFileSync(join(out, 'index.js'), "export { default as LaneFlow } from './LaneFlow.js'\n")
