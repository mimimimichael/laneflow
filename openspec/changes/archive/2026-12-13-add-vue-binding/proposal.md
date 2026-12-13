# Proposal

## Why

Second binding after v1, per D18 (Web Component, Vue, Svelte). Vue apps can already use `<lane-flow>`, but a component gives them slots for item content, Vue's own server rendering and hydration, and typed props.

## What Changes

- New package `laneflow-vue` with a `LaneFlow` component for Vue 3.5 and later.
- Every runtime option except `render`, `release` and `hydrate` is a prop with the same name. The default slot renders each item with `{ item, info }`, teleported into the cell the runtime mounts.
- Callback options are props, so `@end-reached`, `@impression` and `@warning` work as listeners; a promise returned from the end-reached listener works as in the runtime.
- Exposed methods through a template ref: `pause`, `resume`, `paused`, `scrollTo`, `getAnchor`, `inspect`.
- Fix in the runtime: restoring a reading position near the end of the content no longer lands a few items early.
- Server rendering with `serverCount` and `id`, as in React: Vue renders the first items on the server and hydrates them without a mismatch; the runtime takes over without a shift.

## Capabilities

### Modified Capabilities

- `framework-bindings`: Vue binding.

## Impact

- New package `packages/vue` (`laneflow-vue`), peer dependency `vue ^3.5`. Size budget 3 kB gzip without `laneflow` and `vue`.
- Vitest project `vue`; docs page "Vue" with a live demo through `@astrojs/vue`.
