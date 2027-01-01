# Tasks

## 1. Framework registry

- [x] 1.1 Extend `docs/sidebar.mjs` `frameworks` with framework spelling, package, snippet folder and binding component; derive `docs/agents/markdown.mjs` from it
- [x] 1.2 Switch `scripts/docs.test.ts`, `scripts/bindings.test.ts`, `scripts/package-shape.test.ts`, `scripts/package-smoke.mjs`, `scripts/package-readme.mjs`, `scripts/package-docs.mjs` and `scripts/snippets.test.ts` to the registry
- [x] 1.3 Registry completeness test in `scripts/docs.test.ts`

## 2. Web Component option parity

- [x] 2.1 Move option keys, attributes, value and start-only flags to `packages/core/src/element/options.ts`; import them in `element.ts`
- [x] 2.2 Add `value: true` to the catalog's value-compared options; parity tests in `scripts/bindings.test.ts`

## 3. Handle parity

- [x] 3.1 Mark `update`, `layout`, `destroy` as `jsOnly`; key `elementMembers` by the element's members
- [x] 3.2 Derive the element's, React's and Vue's handle types from `LaneFlow`; annotate Vue's exposed handle
- [x] 3.3 Handle-member parity test in `scripts/bindings.test.ts` (including Svelte's exports and the element catalog)

## 4. Guide examples

- [x] 4.1 Test in `scripts/docs.test.ts`: every shared guide section has a code example
- [x] 4.2 Add an example to "Replacing items" in the React, Vue and Svelte guides

## 5. Process

- [x] 5.1 `AGENTS.md` propagation rule and `CONTRIBUTING.md` checklist
- [x] 5.2 `openspec/config.yaml` rules and `.github/PULL_REQUEST_TEMPLATE.md`

## 6. Specs, traceability, release

- [x] 6.1 Traceability mappings, changeset, archive the change, validate with `openspec validate --strict`
