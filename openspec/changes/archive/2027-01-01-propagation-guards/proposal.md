# Proposal

## Why

laneflow ships five ways to use it — plain JavaScript, React, Vue, Svelte and the `<lane-flow>` web component — on one shared runtime. The guards that keep a change from landing in only one of them are uneven:

- A new option must reach React, Vue and Svelte (`scripts/bindings.test.ts`), but the web component's option list, attributes, value-compared options and start-only options are not checked against the catalog in `docs/src/data/options.ts`.
- New members of the runtime handle (`pause`, `resume`, `paused`, `scrollTo`, `getAnchor`, `inspect`) are typed by hand in every binding and on the element; nothing forces them into each of them.
- The framework tracks and packages are listed in a dozen places (`docs/sidebar.mjs`, `docs/agents/markdown.mjs`, `scripts/docs.test.ts`, `scripts/bindings.test.ts`, `scripts/package-shape.test.ts`, `scripts/package-smoke.mjs`, `scripts/package-readme.mjs`, `scripts/package-docs.mjs`, `scripts/snippets.test.ts`), so a new binding can be added to one place and missed in another.
- The guide outline test compares headings only. A behavior change or fix can be described in one framework's guide and CI stays green; nothing requires even a code example in each shared section.

## What Changes

- One framework registry in `docs/sidebar.mjs`: every track carries its framework spelling, package, snippet folder and, for bindings, its component entry. The scripts and the agent-docs integration read their framework and package lists from it; a test fails when a package or docs track is missing from the registry or the registry names something that does not exist.
- Web Component option parity: the element's option keys, attributes, value-compared options and start-only options move into a DOM-free module and are tested against the option catalog.
- Handle-member parity: the catalog marks plain-JavaScript-only members; React, Vue and the element derive their handle types from the runtime handle, and a test scans the bindings (including Svelte's exports) for every member, naming the binding and member when one is missing.
- An example in every shared guide section: each section of the shared guide outline must show a code example; React, Vue and Svelte get one in "Replacing items".
- Propagation in the process: `AGENTS.md` and `CONTRIBUTING.md` get a propagation rule and checklist, `openspec/config.yaml` requires propagation tasks for behavior changes, and a pull request template asks for them.

## Capabilities

### Modified Capabilities

- `framework-bindings`: the web component and the bindings must match the option catalog and the runtime handle.
- `documentation`: one framework registry; a code example in every shared guide section.

## Impact

- `docs/sidebar.mjs`, `docs/agents/markdown.mjs`, `docs/src/data/options.ts`, the scripts under `scripts/` that list packages or tracks, `packages/core/src/element/`, `packages/{react,vue,svelte}/src/`, three guide pages, `AGENTS.md`, `CONTRIBUTING.md`, `openspec/config.yaml`, a pull request template, a changeset and the traceability map.

Out of scope: a shared behavior conformance suite across bindings (candidate follow-up) and automatic checking of guide prose, which stays a review and checklist matter.
