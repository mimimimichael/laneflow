# Proposal

## Why

Svelte is the last large framework without a native laneflow binding. Svelte apps can already use `<lane-flow>`, but a component gives them snippets for item content, Svelte's own server rendering and hydration, typed props and a handle, as React and Vue apps have.

## What Changes

- New package `@laneflow/svelte` with a `LaneFlow` component for Svelte 5.
- Every runtime option except `render`, `release` and `hydrate` is a prop with the same name. An `item` snippet renders each item with `(item, info)`, mounted into the cell the runtime creates.
- Callback options are props (`onEndReached`, `onImpression`, `onWarning`); a promise returned from `onEndReached` works as in the runtime.
- Handle through `bind:this`: `pause`, `resume`, `paused`, `scrollTo`, `getAnchor`, `inspect`.
- Server rendering with `serverCount` and `id`, as in React and Vue: the component renders the first items on the server and hydrates them without a mismatch; the runtime takes over without a shift.
- The package ships `.svelte` source through the `svelte` export condition and has no `default` condition, following the current Svelte library guidance. Packaging spec, package shape test and smoke test learn that rule.
- Full Svelte documentation track: quick start, guide and API reference with compiled examples and a live, server-rendered demo; Svelte tabs on the shared pages; `llms-svelte.txt` and a Svelte framework bundle; Svelte in the framework picker.

## Capabilities

### Modified Capabilities

- `framework-bindings`: Svelte binding; bindings pass on what the app sets; flows with their own server CSS.
- `documentation`: Svelte track as the fifth framework.
- `packaging`: Svelte source package rule in the manifest and smoke test.

## Impact

- New package `packages/svelte` (`@laneflow/svelte`), peer dependency `svelte ^5.0.0`. Size budget 3 kB gzip without `laneflow` and `svelte` (measured from the compiled component).
- Build uses `@sveltejs/package` 4 (`svelte-package`), whose build-time engine is Node `^24.22.0 || >=26.9.0`; CI's Node 24 line satisfies it, local Node 24.12 warns but builds.
- Browser tests in the existing browser Vitest project with `@sveltejs/vite-plugin-svelte`; docs build uses `@astrojs/svelte`.
