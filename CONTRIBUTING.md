# Contributing to laneflow

Thanks for helping. This guide covers setup, the checks every change has to pass, and how design decisions are recorded.

## Setup

Requires Node 22.23 or later (CI uses Node 24, see `.nvmrc`) and pnpm 12.

```sh
pnpm install
pnpm build
```

| Path | Contents |
| --- | --- |
| `packages/core` | Framework-agnostic core and DOM runtime (`@laneflow/core`) |
| `packages/react` | React binding (`@laneflow/react`) |
| `packages/vue` | Vue binding (`@laneflow/vue`) |
| `packages/svelte` | Svelte binding (`@laneflow/svelte`) |
| `docs` | Documentation site (Astro Starlight), with live demos, and its Markdown versions for agents (`docs/agents`) |
| `examples` | Runnable examples, also used by the docs and the end-to-end tests |
| `e2e` | End-to-end and accessibility tests against the docs |
| `perf` | Performance suite |
| `openspec` | Specs, design decisions and tasks |

## Git workflow

`main` is protected: changes land through a pull request that passes CI. Keep the main checkout on `main` and work on a branch in a worktree inside the repository, under `.worktrees/` (gitignored).

### Branches

One topic per branch. Names use a type prefix and a lowercase slug: `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, `perf/`, `chore/`, `ci/`, and `proposal/` for an OpenSpec proposal that does not carry its implementation. If a proposal branch will also carry the implementation, use the type of the implementation from the start (for example `feat/`), or rename the branch when the implementation starts.

### Worktrees

```sh
pnpm worktree new feat/drift-speed   # branch from origin/main in .worktrees/feat/drift-speed
pnpm worktree remove feat/drift-speed
pnpm worktree clean                  # removes worktrees whose branch is merged and clean
```

`pnpm worktree new` fetches `origin`, branches from `origin/main`, copies ignored `.env` files from the main checkout and runs `pnpm install` (`--no-install` skips the install, `--base <ref>` changes the starting point). Run `pnpm build` in the new worktree before the checks that import the built core.

`.worktrees/` is ignored by git and by Biome, and VS Code excludes it from search and file watching (`.vscode/settings.json`). Do not run `git clean -x` in the main checkout: it deletes ignored files, and with them every linked worktree and any uncommitted work in it. Remove worktrees with `pnpm worktree remove` or `pnpm worktree clean`.

### Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, for example `fix(core): keep drift moving when the page is clicked outside the flow`. Use the types above except `proposal/` (a branch prefix, not a commit type), an imperative summary, and a body for the why. Merge commits are exempt. CI checks the pull request title and every non-merge commit of the pull request with commitlint (`commitlint.config.js`).

Commit messages, pull request titles and descriptions, and other repository output carry no tool attribution: no `Co-Authored-By` trailer for a tool and no generated-by footer. CI rejects attribution in commit messages and pull request descriptions.

## Checks

```sh
pnpm lint              # Biome lint and format check (pnpm format fixes)
pnpm typecheck
pnpm test              # unit tests in Node
pnpm test:browser      # runtime and React tests in Chromium, Firefox and WebKit
pnpm docs:build && pnpm test:e2e   # end-to-end and axe tests against the docs
pnpm docs:package      # docs as Markdown into packages/*/docs (needs docs:build)
pnpm test:perf         # performance budgets, Chromium with 4x CPU throttling
pnpm check:packages    # publint --strict and arethetypeswrong on the packed packages
pnpm test:packages     # installs the packed packages in an empty project and imports and requires them
pnpm check:changesets  # no major bumps while below 1.0
pnpm size              # bundle size
pnpm docs:dev          # docs at http://localhost:4321/laneflow/
```

Locally, limit browser tests to the engines you have installed with `LANEFLOW_BROWSERS=chromium`, and point to a custom Chromium with `LANEFLOW_CHROMIUM_PATH`. Shorten the performance suite while you work on it with `LANEFLOW_PERF_DRIFT_MS` and `LANEFLOW_PERF_SOAK_MS`.

CI runs all of these on every pull request.

## Tests

- Every scenario in the specs (`openspec/specs`, and the deltas of open changes) maps to at least one test in `openspec/traceability.json`. `pnpm test` checks that every scenario is mapped and every mapped test exists.
- The layout engine has property-based tests (fast-check); prefer an invariant over a single example where you can.
- Runtime and binding tests run in real browsers, never in jsdom: layout, scrolling and motion cannot be faked.
- A failing test is fixed, never skipped. A flaky test has a cause; find it.
- Code in the README and the docs lives in `docs/src/snippets` and is type-checked (Vue and Svelte files are compiled). The README quotes snippets between `<!-- snippet: path -->` markers, and a test keeps the quotes in sync.
- The animated picture at the top of the README is generated by `pnpm readme:hero` from the demo shop and the layout engine. Run it again after changing `docs/src/data/products.ts` or a picture in `docs/src/assets/products/small`.

## Docs

The docs have one track per framework (plain JavaScript, React, Vue, Svelte, Web Component), each with a quick start, a guide and an API reference. The guides share one outline, so a feature is documented in all five. Option tables come from `docs/src/data/options.ts`, whose types make a missing option a type error. Shared pages (`How it works`) use framework tabs with `syncKey="framework"`.

Every build also writes a Markdown version of each page, `llms.txt`, `llms-full.txt` and one bundle per framework (`docs/agents`). `AGENTS.md` here is for agents working on laneflow; each package has its own `AGENTS.md` for agents using it.

Each package's `README.md`, which npm shows as the package page, is generated from the repository README by `pnpm readme:package`; `pnpm test` fails while one differs.

### Propagating a change

A change in behavior or a fix touches more than the runtime. Check, in the same change:

- every binding that surfaces it: `packages/react`, `packages/vue`, `packages/svelte` and the `<lane-flow>` element in `packages/core/src/element`;
- the shared section of every guide (`docs/src/content/docs/{js,react,vue,svelte,web-component}/guide.mdx`); behavior prose is not checked automatically;
- the snippets under `docs/src/snippets`, which are type-checked or compiled;
- the behavior tests of each binding and the scenarios in `openspec/specs/framework-bindings/spec.md`;
- a changeset.

`pnpm test` fails on the mechanical parts: a new option or handle member missing from a binding or the element, an attribute, value or start-only flag that differs from the catalog, a guide section without a code example, or a package or documentation track missing from the framework registry in `docs/sidebar.mjs`. The guides' prose and the binding behavior tests are checked in review, not by a test.

## Design decisions with OpenSpec

laneflow is planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec). `openspec/specs` describes what laneflow does today; finished changes, with their design decisions, are in `openspec/changes/archive` (the rewrite is `2026-12-13-define-v1-foundation`). The specs describe what laneflow does, as requirements with scenarios; `design.md` records each decision with its reasons and the alternatives that were rejected; `tasks.md` breaks the work into pull requests.

A change in behavior starts with the spec: propose it, agree on it, then implement it. Validate with `openspec validate <change> --strict`. Specs, code, comments, commits and docs are written in English.

The OpenSpec workflows live in `.agents/skills`, the shared directory for coding agents. Claude Code reads project skills only from `.claude/skills`, so a Claude user can create a local copy with `openspec init --tools claude`. `.claude/` is gitignored; never commit it.

## Versions and changesets

Every user-facing change comes with a changeset (`pnpm changeset`). laneflow stays at 0.x until the maintainer declares 1.0, so use `minor` for features and breaking changes and `patch` for fixes; CI rejects `major`. `@laneflow/core`, `@laneflow/react`, `@laneflow/vue` and `@laneflow/svelte` always share a version.

Merging the "Version packages" pull request releases: `.github/workflows/release.yml` builds and tests the packages, publishes them to npm with provenance, and creates the git tags and GitHub releases. Nobody publishes from their own machine. If a publish fails, fix the cause and re-run the failed jobs; versions that are already on npm are skipped.

## Pull requests

Keep a pull request to one topic, with a conventional title (`feat(core): ...`). Fill in the template: what changes for users, the propagation checklist and how you tested it. Performance-sensitive changes should show numbers from `pnpm test:perf`. Link an issue with `Closes #N` when there is one. Pull requests are merged with a merge commit and the branch is deleted on merge.

## Release todo list

What is still open before a release. Tick an item in the pull request that completes it.

### Before the next version on npm

- [ ] Set up a trusted publisher for each of the three packages on npm (GitHub Actions, repository `mimimimichael/laneflow`, workflow `release.yml`, `npm publish` allowed), then delete the `NPM_TOKEN` token and the repository secret. Do this right before merging the next "Version packages" pull request: npm drops a trusted publisher that has not published within 2 days of its creation. 0.1.0 was published with the token, because npm accepts trusted publishers only for packages that already exist.

### 1.0

- [ ] Run 0.1 in a real storefront and fix what turns up.
- [ ] Run the performance suite on a real low-end device, a budget Android phone or a Raspberry Pi class signage player, and publish the results with the release. The CI suite is a main-thread regression gate; it does not model a GPU or a specific device.
- [ ] Check the demos by hand with screen readers: NVDA with Firefox, JAWS with Chrome, VoiceOver with Safari on macOS and on iOS, and TalkBack with Chrome on Android. For each: read the feed in browse mode past the first screen, tab through items and leave the feed with Ctrl+End, pause and resume drift with the pause button, and hear the announcements of the infinite-loading demo with `announce` on. Record the versions and findings with the release.
- [ ] The maintainer declares 1.0. Only then allow `major` changesets.
