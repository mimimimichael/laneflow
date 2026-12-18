# Proposal

## Why

The docs sidebar lists the four framework tracks (plain JavaScript, React, Vue, Web Component) as four top-level sections. They take most of the navigation, push the shared pages down, and the previous/next links run from one framework's API reference into the next framework's quick start. A reader uses one framework at a time.

## What Changes

- One framework picker in the sidebar replaces the four track sections. Below it, the sidebar shows the quick start, guide and API reference of one framework.
- On a framework page, the picker shows that framework and leads to the same page (quick start, guide or API reference) of the framework picked.
- Shared pages show the reader's framework: the one last visited or picked, or plain JavaScript by default. It is remembered with the same key as the synced framework tabs, so the picker and the tabs always agree.
- Previous/next links stay within one track.
- The Markdown for agents is unchanged: it is built from the same sidebar configuration.

## Capabilities

### Modified Capabilities

- `documentation`: navigation by framework.

## Impact

- `docs/sidebar.mjs` (framework list), a sidebar override (`docs/src/components/Sidebar.astro`) and a Starlight route middleware (`docs/src/route-data.ts`).
- `e2e/docs.spec.ts`. No package changes, so no changeset.
