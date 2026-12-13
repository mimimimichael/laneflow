// Prints the bundle sizes as a Markdown table, for the CI job summary.
// Usage: size-limit --json | node scripts/size-summary.mjs
let input = ''
for await (const chunk of process.stdin) input += chunk
const rows = JSON.parse(input).map(
  (entry) =>
    `| ${entry.name} | ${(entry.size / 1000).toFixed(2)} kB | ${(entry.sizeLimit / 1000).toFixed(1)} kB | ${entry.passed ? 'ok' : 'over'} |`,
)
console.log(
  [
    '## Bundle size (min + gzip)',
    '',
    '| Package | Size | Ceiling | |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n'),
)
