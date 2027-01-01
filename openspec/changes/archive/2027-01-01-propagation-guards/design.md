# Design

## Context

The option catalog in `docs/src/data/options.ts` is typed against the runtime's types, so a new or removed option fails type checking until it is documented; `scripts/bindings.test.ts` already walks the catalog to check React, Vue and Svelte pass every option on. Three mechanical gaps remain (the element, the runtime handle, the framework lists) and one that is prose: a behavior change can be described in one guide only.

## Decisions

### S1: One framework registry in `docs/sidebar.mjs`

`docs/sidebar.mjs` already exports `frameworks`, the list Starlight and the agent-docs integration share. Each entry gains `framework` (the spelling in the option catalog), `pkg` (the package directory), `snippets` (the snippet folder) and, for bindings, `component` (the entry source). `docs/agents/markdown.mjs` derives its map from the registry instead of keeping a second list. `scripts/docs.test.ts`, `scripts/bindings.test.ts`, `scripts/package-shape.test.ts`, `scripts/package-smoke.mjs`, `scripts/package-readme.mjs`, `scripts/package-docs.mjs` and `scripts/snippets.test.ts` read the registry; a test checks that every `packages/*` directory (except `core`) and every framework directory under `docs/src/content/docs` is registered, and that every registered package, component and snippet folder exists.

Alternative considered: a new `scripts/frameworks.mjs`. The sidebar is already imported by the docs build and the scripts can import it without a build step; one list beats two.

### S2: Element option metadata in a DOM-free module

`packages/core/src/element/element.ts` keeps its option keys, attributes and flags in top-level constants. Moving them to `packages/core/src/element/options.ts` (types from `../index.ts`, no DOM access) lets `scripts/bindings.test.ts` import them in Node and compare them with the catalog: option keys, attribute names and their option, options compared by value and options read only at start. The catalog gains an optional `value: true` flag for the options compared by value. The existing rule that the element folder imports only the public root entry stays.

### S3: Handle parity through types where possible, a source scan where not

The handle catalog in `docs/src/data/options.ts` is keyed by `keyof LaneFlow<unknown>`; it marks `update`, `layout` and `destroy` as `jsOnly`. The element class implements `Omit<LaneFlow<unknown>, 'update' | 'layout' | 'destroy' | 'scrollTo'>`, React's and Vue's `LaneFlowHandle` derive from the runtime handle, and `elementMembers` is keyed by the element's members. A new runtime member therefore fails type checking until it is exposed and documented. Svelte's component exports cannot be constrained structurally, so the binding test also scans the sources: each binding must mention every non-`jsOnly` member in its handle interface and implementation, or as an export for Svelte; the element must list it in `elementMembers` (`scrollTo` as `scrollToItem`).

### S4: A code example in every shared guide section

The outline test keeps headings in step; a second test requires each section of the shared outline (all but the last, framework-specific section) to contain a fenced code block, a `<Code>` snippet or a `<Demo>`. React, Vue and Svelte get one in "Replacing items". Prose cannot be checked: behavior changes stay covered by the rules in `AGENTS.md` and `CONTRIBUTING.md`, the OpenSpec task rules and the pull request template.

Alternatives considered: a shared conformance suite that runs the same behavior checks against every binding (stronger, larger change; follow-up) and requiring the same snippet topics in every track (more docs churn for less coverage).

### S5: Process rules

`AGENTS.md` and `CONTRIBUTING.md` state that a behavior change or fix updates every binding that surfaces it, all five guides, the snippets and the binding tests. `openspec/config.yaml` adds rules for proposals and tasks, and `.github/PULL_REQUEST_TEMPLATE.md` repeats the checklist. No new CI job is needed: the new tests run in `pnpm test` and `pnpm typecheck`.
