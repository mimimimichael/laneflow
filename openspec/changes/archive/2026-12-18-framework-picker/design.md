# Design

## Context

Starlight renders one sidebar from a static configuration. Its synced tabs (`<Tabs syncKey="framework">`) already remember a framework in `localStorage` under `starlight-synced-tabs__framework`, with the tab label as the value.

## Decisions

### D1: Keep the sidebar configuration, change how it renders

`docs/sidebar.mjs` keeps one group per framework, because the Markdown outputs for agents and the packaged docs derive their pages and framework bundles from it. A route middleware removes the other tracks from the sidebar of a framework page and recomputes previous/next over what is left. A sidebar override renders the remaining track groups under the picker instead of as top-level groups.

### D2: A native select

The picker is a labelled `<select>`: keyboard, screen reader and mobile support come for free. On a framework page, choosing navigates to the same page of the other track; on a shared page, it switches the track shown without navigation.

### D3: One remembered framework, shared with the tabs

The picker reads and writes the synced tabs' key, storing the tab label (`JavaScript`, `React`, `Vue`, `Web Component`). Visiting a framework page stores its framework. Picking a framework on a shared page clicks the matching tab, which Starlight syncs and stores; picking a tab updates the picker. An inline script shows the remembered track before the sidebar paints, so there is no flash of the default track.

### D4: Shared pages render every track

Shared pages are static, so they render all four tracks and hide all but one. Without JavaScript, the default track shows. Previous/next on shared pages follow the default track.
