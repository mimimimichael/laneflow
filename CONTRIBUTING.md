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
| `packages/core` | Framework-agnostic core and DOM runtime (`laneflow`) |
| `packages/react` | React binding (`laneflow-react`) |
| `packages/vue` | Vue binding (`laneflow-vue`) |
| `docs` | Documentation site (Astro Starlight), with live demos, and its Markdown versions for agents (`docs/agents`) |
| `examples` | Runnable examples, also used by the docs and the end-to-end tests |
| `e2e` | End-to-end and accessibility tests against the docs |
| `perf` | Performance suite |
| `openspec` | Specs, design decisions and tasks |

## Checks

```sh
pnpm lint              # Biome lint and format check (pnpm format fixes)
pnpm typecheck
pnpm test              # unit tests in Node
pnpm test:browser      # runtime and React tests in Chromium, Firefox and WebKit
pnpm docs:build && pnpm test:e2e   # end-to-end and axe tests against the docs
pnpm docs:package      # docs as Markdown into packages/*/docs (needs docs:build)
pnpm test:perf         # performance budgets, Chromium with 4x CPU throttling
pnpm check:packages    # publint and arethetypeswrong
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
- Code in the README and the docs lives in `docs/src/snippets` and is type-checked (Vue files are compiled). The README quotes snippets between `<!-- snippet: path -->` markers, and a test keeps the quotes in sync.

## Docs

The docs have one track per framework (plain JavaScript, React, Vue, Web Component), each with a quick start, a guide and an API reference. The guides share one outline, so a feature is documented in all four. Option tables come from `docs/src/data/options.ts`, whose types make a missing option a type error. Shared pages (`How it works`) use framework tabs with `syncKey="framework"`.

Every build also writes a Markdown version of each page, `llms.txt`, `llms-full.txt` and one bundle per framework (`docs/agents`). `AGENTS.md` here is for agents working on laneflow; each package has its own `AGENTS.md` for agents using it.

## Design decisions with OpenSpec

laneflow is planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec). `openspec/specs` describes what laneflow does today; finished changes, with their design decisions, are in `openspec/changes/archive` (the rewrite is `2026-12-13-define-v1-foundation`). The specs describe what laneflow does, as requirements with scenarios; `design.md` records each decision with its reasons and the alternatives that were rejected; `tasks.md` breaks the work into pull requests.

A change in behavior starts with the spec: propose it, agree on it, then implement it. Validate with `openspec validate <change> --strict`. Specs, code, comments, commits and docs are written in English.

## Versions and changesets

Every user-facing change comes with a changeset (`pnpm changeset`). laneflow stays at 0.x until the maintainer declares 1.0, so use `minor` for features and breaking changes and `patch` for fixes; CI rejects `major`. `laneflow`, `laneflow-react` and `laneflow-vue` always share a version.

## Pull requests

Keep a pull request to one topic. Describe what changes for users and how you tested it. Performance-sensitive changes should show numbers from `pnpm test:perf`.

## Release todo list

What is still open before a release. Tick an item in the pull request that completes it.

### 0.1, the first version on npm

- [ ] Decide the npm names. `laneflow`, `laneflow-react` and `laneflow-vue` are placeholders; check that the chosen names are free. If they change, update the packages, the README, the docs, the pending changesets and `AGENTS.md`.
- [ ] Remove `private: true` from the three packages.
- [ ] Remove the note about placeholder names and the missing npm release from the README.
- [ ] Merge the "Version packages" pull request, which bumps the packages to 0.1.0. It stays open until everything above is done.
- [ ] Publish 0.1.0 by hand from `main`, with the docs packaged (`pnpm docs:build && pnpm docs:package`). npm accepts trusted publishing only for packages that already exist.
- [ ] Set up npm trusted publishing for `.github/workflows/release.yml` and add its `publish-script`, as described at the top of that file, so later versions publish from CI.

### 1.0

- [ ] Run 0.1 in a real storefront and fix what turns up.
- [ ] Run the performance suite on a real low-end device, a budget Android phone or a Raspberry Pi class signage player, and publish the results with the release. The CI suite is a main-thread regression gate; it does not model a GPU or a specific device.
- [ ] Check the demos by hand with screen readers: NVDA with Firefox, JAWS with Chrome, VoiceOver with Safari on macOS and on iOS, and TalkBack with Chrome on Android. For each: read the feed in browse mode past the first screen, tab through items and leave the feed with Ctrl+End, pause and resume drift with the pause button, and hear the announcements of the infinite-loading demo with `announce` on. Record the versions and findings with the release.
- [ ] Make the "no dropped frame" checks of the performance suite reliable on shared CI machines. "react: appending 1,000 items while drifting" now and then drops a single frame (1 of 24 local runs, before and after the fixes of December 2026), mostly far away from an append. Find out whether laneflow or the machine causes it, for example from a trace of the main thread.
- [ ] The maintainer declares 1.0. Only then allow `major` changesets.
