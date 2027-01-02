# Proposal

## Why

The docs have a framework picker, but picking a framework only changes the sidebar track and the few shared pages that already use synced framework tabs (`drift`, `tools`). The Demos pages always show plain TypeScript, HTML and CSS, and Accessibility, Server rendering, Layout and Looping show plain-JavaScript examples only. A reader who picked React, Vue, Svelte or the Web Component still reads another framework's code. The picker is also buried in the sidebar instead of being a top-level choice.

## What Changes

- The framework picker moves to the site header (and the mobile menu), so it is a top-level choice visible on every page. The sidebar track, framework code and live demos follow it.
- Every shared page with framework-specific code shows the reader's framework: Demos show only the chosen framework's code without tabs, while Accessibility, Server rendering, Layout, Looping, Drift and Tools use synced framework tabs. Framework-neutral pages (Concepts, Performance) and the React migration guide stay shared.
- Each of the six demos gets a live implementation in every framework (JavaScript, React, Vue, Svelte, Web Component). The live demo and the code on a demo page follow the selected framework, so the code shown is still the code that runs there.
- Demo snippets live in each framework's snippet folder; the stylesheet of a demo is shared across frameworks.
- Tests enforce the mechanical parts: every shared page's framework tabs list every framework, demo pages show only the chosen framework's code without tabs, every demo has code in every framework, and the picker lives in the header.

## Capabilities

### Modified Capabilities

- `documentation`: navigation by framework (top-level picker), demos for common tasks (live demo and code per framework), shared pages follow the framework.

## Impact

- `docs/sidebar.mjs`, `docs/src/components/` (header, mobile menu footer, sidebar, picker, demos), `docs/src/scripts/` (framework state and demo mounting), `docs/src/content/docs/` (shared pages and demos), `docs/src/snippets/` (demo and shared-page snippets in every framework), `docs/src/data/` if needed, `e2e/` and `scripts/docs.test.ts`, `openspec/traceability.json`, `IDEAS.md`.
- No package or runtime changes, so no changeset.
