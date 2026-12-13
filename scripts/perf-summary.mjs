// Prints performance results as Markdown, for the CI job summary.
// Usage: node scripts/perf-summary.mjs [perf/results.json]
import { readFileSync } from 'node:fs'

const file = process.argv[2] ?? 'perf/results.json'
const { meta, results } = JSON.parse(readFileSync(file, 'utf8'))
const lines = [
  `## Performance (Chromium, ${meta.throttling}x CPU throttling)`,
  '',
  '| Scenario | Measurement | Value |',
  '| --- | --- | --- |',
]
for (const [scenario, values] of Object.entries(results)) {
  for (const [name, value] of Object.entries(values))
    lines.push(`| ${scenario} | ${name} | ${value} |`)
}
console.log(lines.join('\n'))
