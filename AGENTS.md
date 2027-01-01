# Working on laneflow

Notes for coding agents (and people) changing laneflow itself. To *use* laneflow in another project, read the docs instead: https://mimimimichael.github.io/laneflow/llms.txt

## What this is

A pnpm monorepo for laneflow: endless, virtualized, optionally drifting lanes of items with known aspect ratios.

| Path | Contents |
| --- | --- |
| `packages/core` | `@laneflow/core`: layout engine (`src/layout`), DOM runtime (`src/runtime`), custom element (`src/element`), `server` and `debug` entries |
| `packages/react` | `@laneflow/react` |
| `packages/vue` | `@laneflow/vue` |
| `packages/svelte` | `@laneflow/svelte` |
| `docs` | Astro Starlight site; `docs/src/data/options.ts` is the single source for every option table; `docs/agents` turns pages into Markdown and `llms*.txt` |
| `docs/src/snippets` | Every code example of the README and the docs, type-checked or compiled |
| `e2e`, `perf` | Playwright end-to-end, accessibility and performance suites |
| `openspec` | Specs (`openspec/specs`), open changes and archived decisions |

## Commands

```sh
pnpm install && pnpm build     # bindings and tests import the built core
pnpm lint                      # Biome; pnpm format fixes
pnpm typecheck
pnpm test                      # unit tests in Node, incl. traceability and snippet checks
pnpm test:browser              # runtime and binding tests in real browsers
pnpm docs:build && pnpm test:e2e
pnpm docs:package              # Markdown docs into packages/*/docs
pnpm check:packages && pnpm test:packages && pnpm size
pnpm worktree new feat/x       # branch from origin/main in .worktrees/feat/x
pnpm worktree clean            # remove worktrees whose branch is merged and clean
```

Locally, `LANEFLOW_BROWSERS=chromium` limits browser tests to one engine. Run `pnpm build` again after changing `packages/core`: the bindings resolve `@laneflow/core` from its `dist`.

## Rules

- **Spec first.** A change in behavior starts as an OpenSpec change (`openspec new change <name>`, then proposal, design, specs, tasks), validated with `openspec validate <name> --strict`. Archive it when the work is merged.
- **Every scenario has a test.** `openspec/traceability.json` maps each scenario to test names; `pnpm test` fails on an unmapped scenario or a missing test.
- **Real browsers only.** Runtime and binding tests never use jsdom. Never skip or loosen a failing test; find the cause.
- **Changes propagate.** A behavior change or fix updates, in the same change, every binding that surfaces it (React, Vue, Svelte and the `<lane-flow>` element in `packages/core/src/element`), the shared section of every framework guide (`docs/src/content/docs/{js,react,vue,svelte,web-component}/guide.mdx`), the snippets and the binding tests. A new option goes into `docs/src/data/options.ts` (a type check fails otherwise). `scripts/bindings.test.ts` and `scripts/docs.test.ts` enforce the mechanical parts: options, attributes, value and start-only flags, handle members, the guide outline and an example in every shared section, and the framework registry in `docs/sidebar.mjs`. Guide prose and binding behavior tests are on you; see "Propagating a change" in `CONTRIBUTING.md`.
- **Code examples** live in `docs/src/snippets`.
- **Bindings use public entries only.** `scripts/bindings.test.ts` enforces it.
- **Changesets.** Every user-facing change has one; stay on `minor`/`patch` while below 1.0.
- **Branches and commits.** `main` is protected; changes land through a pull request. Branch names are `<type>/<slug>` with a type of `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `chore`, `ci`, or `proposal` (an OpenSpec proposal without its implementation; if the branch will also carry the implementation, use the implementation's type from the start or rename it). Commits and pull request titles follow Conventional Commits; CI runs commitlint on the title and the non-merge commits.
- **Worktrees.** Keep the main checkout on `main`; work on a branch in `.worktrees/<branch>` created with `pnpm worktree new <type>/<slug>`. Remove merged worktrees with `pnpm worktree clean`. Never run `git clean -x` in the main checkout: it deletes ignored files, including `.worktrees/`.
- **No tool attribution.** Commit messages, pull request titles and descriptions, and other repository output carry no attribution to Claude Code or other tools: no `Co-Authored-By` trailer for a tool and no generated-by footer. CI rejects attribution in commit messages and pull request descriptions.
- **English** for code, comments, commits, specs and docs.
- **Size.** The core has a 15 kB budget (`.size-limit.json`); performance budgets are in `openspec/specs/performance`.

See `CONTRIBUTING.md` for details.
