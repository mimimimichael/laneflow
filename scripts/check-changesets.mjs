// While laneflow is below 1.0 (design decision D19), a `major` changeset
// would release 1.0.0. Only the maintainer decides that, so it fails here.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(import.meta.dirname, '..', '.changeset')
const version = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'packages/core/package.json'), 'utf8'),
).version
const below1 = Number(version.split('.')[0]) < 1

const offending = readdirSync(dir)
  .filter((name) => name.endsWith('.md') && name !== 'README.md')
  .filter((name) => {
    const front = readFileSync(join(dir, name), 'utf8').split('---')[1] ?? ''
    return /:\s*major\s*$/m.test(front)
  })

if (below1 && offending.length > 0) {
  console.error(
    `laneflow ${version} is below 1.0: use "minor" instead of "major" (decision D19). Found in: ${offending.join(', ')}`,
  )
  process.exit(1)
}
console.log(`Changesets OK (laneflow ${version}${below1 ? ', 0.x: no major bumps' : ''}).`)
