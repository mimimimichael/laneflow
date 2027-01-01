<!-- Title: Conventional Commits, e.g. feat(core): add a drift speed option. See "Git workflow" in CONTRIBUTING.md. -->

## What changes

<!-- What changes for users, and why. -->

## Propagation

- [ ] Every binding that surfaces the change is updated: React, Vue, Svelte and the `<lane-flow>` web component (or the change is plain-JavaScript-only and the catalog says so)
- [ ] The shared section of every framework guide is updated, with a code example where the behavior changed
- [ ] Snippets in `docs/src/snippets` are updated and compile
- [ ] Binding behavior tests cover the change; spec scenarios are mapped in `openspec/traceability.json`
- [ ] A changeset is included

## Testing

<!-- How you tested it, and numbers from `pnpm test:perf` for performance-sensitive changes. -->
