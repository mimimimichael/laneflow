# Tasks

Each numbered group is delivered as one pull request.

## 1. Repository reset and tooling

- [x] 1.1 Add `.gitignore`, `.editorconfig` and a pinned Node version (`.nvmrc` / `engines`); verify a clean clone installs with the pinned version
- [x] 1.2 Set up the pnpm workspace with `packages/core`, `packages/react`, `docs/` and `examples/`; verify `pnpm install` succeeds from a clean clone
- [x] 1.3 Configure TypeScript (strict), tsdown (ESM only), Biome, Vitest (node + browser mode for Chromium, Firefox, WebKit) and Playwright; verify `pnpm build`, `pnpm lint`, `pnpm test` and `pnpm typecheck` pass on an empty placeholder export
- [x] 1.4 Add publint, arethetypeswrong and size-limit with the budgets from the performance spec; verify a build fails when a budget is artificially lowered
- [x] 1.5 Add GitHub Actions CI running lint, typecheck, unit, browser, e2e and package checks on every pull request; verify a green run on the PR
- [x] 1.6 Add Changesets and a release workflow with npm provenance (publishing stays disabled until the npm scope is decided); verify `pnpm changeset status` works
- [x] 1.7 Scaffold the Astro Starlight docs site with a GitHub Pages deploy workflow and an empty "Concepts" page carrying the mental model and vocabulary (D8); verify the site builds and the page renders

## 2. Core: sizing and placement

- [x] 2.1 Implement item sizing from aspect ratio plus `extra` with invalid-input handling and dev warnings; verify every `item-sizing` scenario has a passing test
- [x] 2.2 Implement responsive lane count from breakpoints including no-match fallback, and gaps; verify `lane-layout` scenarios for lane count and gaps pass
- [x] 2.3 Implement shortest-lane placement at a reference lane size per lane count; verify determinism, even distribution, fewer-items-than-lanes, empty list and stable-lanes-while-resizing scenarios pass
- [x] 2.4 Implement append-only incremental placement with accessor caching by key; verify appending does not move placed items and accessors run once per item
- [x] 2.5 Add fast-check property tests (no overlap, exact gaps within one device pixel, determinism, finite positions for any input); verify they pass with at least 10,000 generated cases in CI
- [x] 2.6 Document sizing, lanes and placement in the docs with a runnable `computeLayout()` example; verify the example runs as written

## 3. Core: windowed layout, looping and rebasing

- [x] 3.1 Implement windowed layout queries (items intersecting a main-axis range per lane) with per-frame cost independent of item count; verify a benchmark test shows equal query cost for 1,000 and 100,000 items within 10%
- [x] 3.2 Implement the infinite loop sequence (repetitions with distinct identities, both directions, loading before looping); verify all `looping` scenarios that need no DOM pass
- [x] 3.3 Implement coordinate rebasing for unbounded running time; verify a property test that a 7-day drift simulation keeps positions finite and precise
- [x] 3.4 Document looping and its limits (small catalogs, footer) in the docs; verify the page builds

## 4. DOM runtime: scrolling, virtualization and loading

- [x] 4.1 Implement the runtime with the `self` scroll source, resize handling and scroll anchoring on relayout; verify `user-scroll` scenarios for shared scroll, native behavior and anchoring pass in all three browsers
- [x] 4.2 Implement per-lane virtualization with overscan and the focused-item-stays-mounted rule; verify `virtualization` scenarios pass in browser tests
- [x] 4.3 Implement infinite loading (threshold, one request per end, exhausted source); verify `infinite-loading` scenarios pass, including scrolling back and forth during a pending request
- [x] 4.4 Implement wheel handling (`auto`, `native`, `horizontal`); verify all wheel scenarios pass in browser tests
- [x] 4.5 Implement the `window` scroll source (vertical only, forward user loop, `overflow-anchor` handling); verify every scroll scenario also passes in `window` mode
- [x] 4.6 Add a vanilla example and docs page for the runtime; verify the example works with JavaScript and no framework

## 5. Drift

- [x] 5.1 Implement time-based, injectable-clock per-lane drift with speed and direction; verify the opposite-lanes scenario with a fake clock
- [x] 5.2 Implement pause on interaction, eased resume after idle, programmatic pause and reduced-motion default; verify all `drift` scenarios pass in browser tests
- [x] 5.3 Combine drift with looping in both directions and rebasing; verify a lane drifting backward loops seamlessly in browser tests
- [x] 5.4 Add the fullscreen signage example with opposite lanes and document drift; verify the example runs and is listed in the docs

## 6. Accessibility

- [x] 6.1 Implement feed semantics with busy state, item-order DOM, keyboard focus handling and hiding loop repetitions from assistive technology; verify `accessibility` scenarios pass with keyboard browser tests
- [x] 6.2 Implement the optional pause control and expose pause state for custom controls; verify the WCAG 2.2.2 scenario passes
- [x] 6.3 Run axe against every docs example in Playwright; verify zero violations
- [x] 6.4 Document accessibility guarantees and what applications must do themselves; verify the page builds

## 7. Impressions, scroll-to and debug overlay

- [x] 7.1 Implement impression events (threshold time and share, one per appearance, repetition flag, hidden-document rule); verify all `impressions` scenarios pass with a fake clock and in browser tests
- [x] 7.2 Implement scroll-to by key or index with alignment, smooth motion, reduced motion and drift pause; verify all `programmatic-scroll` scenarios pass
- [x] 7.3 Implement the debug overlay as a separate entry point; verify `debug-overlay` scenarios pass and size-limit shows it is excluded when not imported
- [x] 7.4 Document all three features with examples; verify the examples run

## 8. Server rendering

- [x] 8.1 Implement server output of the first N items with per-lane-count CSS (container queries and `calc()`); verify `server-rendering` scenarios with JavaScript disabled in Playwright
- [x] 8.2 Implement shift-free hydration; verify every server-rendered item keeps position and size within one device pixel across breakpoints
- [x] 8.3 Document SSR with an example; verify the example renders without JavaScript

## 9. React binding

- [x] 9.1 Implement `LaneFlow` on the public runtime API with accessors, render callback and imperative handle (pause, resume, scrollTo); verify the binding uses no internal runtime APIs
- [x] 9.2 Run the binding test suite against React 18 and React 19, including strict mode and SSR; verify all `framework-bindings` scenarios pass on both versions
- [x] 9.3 Port the docs examples to React (storefront category page, photo stream, infinite loading against a real API); verify they pass the e2e and axe suites

## 10. Performance suite

- [x] 10.1 Implement the Playwright performance suite with 4x CPU throttling (frame drops, long tasks, per-frame cost ratio, first layout, append cost); verify every `performance` scenario is measured and enforced in CI
- [x] 10.2 Implement the accelerated soak test for memory; verify heap stays flat
- [x] 10.3 Publish benchmark results on a docs page; verify the page builds

## 11. Release readiness

- [x] 11.1 Write the README, a migration guide from react-lanelayout 0.x, and contributing guide; verify all code snippets in them compile in a docs test
- [x] 11.2 Verify all specs' scenarios are mapped to passing tests with a traceability check script
- [x] 11.3 Replace the manual Raspberry Pi 5 check with calibrated CPU throttling (D21); verify the CI run reports the throttling rate and the calibration target is set

## Workflow follow-up

- Decide the npm scope with the maintainer before enabling publishing.
- Deprecate the `react-lanelayout` npm package and archive its repository with a pointer to laneflow (maintainer action).
- Archive the change after review once all groups are merged.
