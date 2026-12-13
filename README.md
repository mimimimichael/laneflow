# laneflow

Endless, drifting, virtualized lanes for storefronts and screens. Successor of [react-lanelayout](https://github.com/mimimimichael/react-lanelayout).

Work in progress: the v1 plan lives in [`openspec/`](openspec/).

## Development

Requires Node 22.23+ (see `.nvmrc`) and pnpm 12.

```sh
pnpm install
pnpm build          # build all packages
pnpm lint           # Biome lint + format check
pnpm typecheck
pnpm test           # unit tests (Node)
pnpm test:browser   # browser tests in Chromium, Firefox and WebKit
pnpm docs:build && pnpm test:e2e
pnpm check:packages # publint + arethetypeswrong
pnpm size           # bundle size budgets
pnpm docs:dev       # docs site at http://localhost:4321/laneflow/
```

Locally, limit browser tests to installed engines with `LANEFLOW_BROWSERS=chromium`; point to a custom Chromium binary with `LANEFLOW_CHROMIUM_PATH`.

| Path             | Contents                                             |
| ---------------- | ---------------------------------------------------- |
| `packages/core`  | Framework-agnostic core and DOM runtime (`laneflow`) |
| `packages/react` | React binding                                        |
| `docs`           | Documentation site (Astro Starlight)                 |
| `examples`       | Runnable examples                                    |
| `openspec`       | Specs, design decisions and tasks                    |

Package names are placeholders and the packages are private until the npm scope is decided.
