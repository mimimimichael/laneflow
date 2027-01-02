# Design

## Context

The docs site is Astro Starlight. A framework picker in the sidebar (`docs/src/components/Sidebar.astro`) stores the chosen framework in `localStorage` under `starlight-synced-tabs__framework`, the key Starlight uses for `<Tabs syncKey="framework">`. Only `drift.mdx` and `tools.mdx` have synced framework tabs. The six demo pages render plain-JavaScript recipes from `docs/src/snippets/js/demos`, and the live demos run the same vanilla code. The docs site already integrates React, Vue and Svelte (`@astrojs/react`, `@astrojs/vue`, `@astrojs/svelte`).

## Decisions

### D1: The picker is a top-level choice in the header

The picker moves from the sidebar to the site header on desktop and to the mobile menu footer on small screens. A `FrameworkPicker.astro` component renders a native `<select>` labelled "Framework"; `Header.astro` and `MobileMenuFooter.astro` overrides add it. The sidebar keeps its track switching and reads the same remembered framework.

### D2: One client module owns the framework state

`docs/src/scripts/framework.ts` reads and writes the Starlight synced-tabs key and emits a `laneflow-framework-change` event when the framework changes. The picker, the sidebar track and the live demos listen to it. Clicking a synced framework tab also emits the event. On a framework page, choosing another framework navigates to the same page in the other framework's track; on a shared page it switches the sidebar track, tabs and demos without navigation. The inline pre-paint scripts keep the sidebar track and tab selection from flashing the default framework.

### D3: Every shared page follows the framework

Shared pages with framework-specific code, except the demo pages, put it in `<Tabs syncKey="framework">` with the five labels from the registry (`JavaScript`, `React`, `Vue`, `Svelte`, `Web Component`). Starlight syncs these tabs across the page and across pages. The Markdown converter already keeps only the matching framework's tab for framework bundles, so the shared pages' agent docs stay per framework. Core-only explanations (`computeLayout`, `createLayout`) stay shared, with framework tabs showing how the options reach each binding.

### D4: Live demos in every framework

Each demo has a snippet in every framework's snippet folder: a component for React, Vue and Svelte, a function plus HTML for the Web Component, and the existing TypeScript plus HTML for plain JavaScript. The stylesheet stays one shared file per demo. Each demo page renders a container; a client module mounts the selected framework's snippet into it, unmounting and cleaning up the previous one. Framework modules are loaded with dynamic imports, so a page loads only the selected framework's runtime. React components are mounted with `createRoot`, Vue components with `createApp`, Svelte components with `mount`, and vanilla/element snippets are called directly. The live demo and the code shown come from the same snippet file, so the code on the page is the code that runs there.

Demo pages show the code in `FrameworkCode.astro`, not in tabs: it renders one panel per framework and shows only the chosen framework's panel, switching with the header picker and the remembered framework. An inline pre-paint script picks the remembered panel so the code does not flash the default framework. In development, `Head.astro` adds React's refresh preamble, because demo pages load React components at runtime without a React island.

### D5: Tests enforce the mechanical parts

`scripts/docs.test.ts` checks that every synced framework tab set lists every framework, that every demo has a snippet in every framework's folder, that demo pages show only the chosen framework's code without tabs, and that shared pages with framework code use synced tabs. Vue and Svelte compile tests scan the demo subfolders too. End-to-end tests check the picker in the header, framework switching on shared pages and demos, that demo pages have no framework tabs, and a live demo in every framework.
