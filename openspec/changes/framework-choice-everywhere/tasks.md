# Tasks

## 1. Top-level framework picker

- [x] 1.1 Shared client module for framework state (`docs/src/scripts/framework.ts`)
- [x] 1.2 `FrameworkPicker.astro`, `Header.astro` and `MobileMenuFooter.astro` overrides; move the picker out of the sidebar
- [x] 1.3 Sidebar track switching follows the header picker and remembered framework
- [x] 1.4 Update end-to-end tests for the header picker and shared-page switching

## 2. Shared pages follow the framework

- [x] 2.1 Accessibility: synced framework tabs for pause control, item names, announcements and rem text
- [x] 2.2 Server rendering: synced framework tabs for rendering and client takeover
- [x] 2.3 Layout: framework tabs for layout options around the shared `computeLayout` example
- [x] 2.4 Looping: framework tabs for enabling looping around the shared `createLayout` example
- [x] 2.5 Drift and Tools: convert remaining framework-specific snippets to synced tabs
- [x] 2.6 Snippets for every framework compile or type-check

## 3. Live demos in every framework

- [x] 3.1 React demo components for all six demos
- [x] 3.2 Vue demo components for all six demos
- [x] 3.3 Svelte demo components for all six demos
- [x] 3.4 Web Component demo snippets for all six demos
- [x] 3.5 Shared demo mounting module and Astro demo wrappers that switch with the framework
- [x] 3.6 Demo pages show synced framework tabs with the selected framework's complete code
- [x] 3.7 Update the demos overview and page prose for the framework choice
- [x] 3.8 End-to-end smoke tests for a live demo in every framework and code switching

## 4. Tests, specs and release

- [x] 4.1 Compile tests scan snippet subfolders; docs tests enforce framework tabs and demo snippets
- [x] 4.2 Traceability mappings for the new scenarios
- [x] 4.3 `IDEAS.md` records the accepted decision
- [x] 4.4 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm docs:build`, `pnpm test:e2e` (Chromium), `openspec validate framework-choice-everywhere --strict`
