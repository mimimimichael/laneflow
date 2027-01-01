# Design

## Context

Mirrors the React and Vue bindings: stable accessors and callbacks, value comparison for object options, framework-owned server markup with `hydrate: false`. Svelte 5 differs in three places: it has no portal, its components are compiled per environment (client and server), and current library guidance ships `.svelte` source rather than compiled components.

## Decisions

### S1: Svelte 5 component in `.svelte` source, packaged with `svelte-package`

The component uses runes and snippets and ships its `.svelte` source through the `svelte` export condition (`types` first, `svelte` last, no `default`), so the consumer's Svelte compiler builds the right client and server code. The package is built with `@sveltejs/package` 4 (`svelte-package --input src --output dist`), the current official tool: it transpiles TypeScript, copies `.svelte` files with rewritten imports, and generates declarations into `dist/types`.

Toolchain: `@sveltejs/package` 4 declares `engines.node ^24.22.0 || >=26.9.0` and depends on TypeScript 7.1 itself, so the repository's TypeScript 7.0.2 stays. CI uses the latest Node 24 from `.nvmrc`, which satisfies the engine. Locally Node 24.12 only gets an engine warning and builds correctly; the published package keeps `engines.node >=22.12.0`, because consumers only need a Svelte 5 compiler. Alternatives: `@sveltejs/package` 3 (older `dist` layout, TypeScript 6 peer) or a custom copy script with hand-written declarations (more code, declarations drift). Both rejected.

### S2: One mounted Svelte component per cell

Svelte has no portal, so the runtime's `render(cell, item, info)` mounts a small wrapper component (`Cell.svelte`) into the cell with `mount()`, and `release` unmounts it. A per-cell `$state` props object carries `item`, `info` and the current `item` snippet, so a cell re-renders in place when its item, size or snippet changes; `mount()` renders synchronously and Svelte flushes updates in a microtask, before paint, so new cells never show up empty.

### S3: Callbacks as props

`onEndReached`, `onImpression` and `onWarning` are ordinary props. Stable wrappers keep one identity for the runtime and call the latest prop; the last end request is remembered per component by `items` identity, so a pending request is not repeated for the same items. Without `onWarning`, warnings go to the console, as in the runtime.

### S4: Updates without restart

An `$effect` reads the props into a snapshot and compares it with what was applied: plain options by identity, `lanes`, `drift`, `impressions` and `announce` by value, optional accessors and callbacks by presence. Only changed options reach `flow.update`. Accessors and callbacks are wrapped once, so new function identities never restart the flow. `initialAnchor` and `serverCount` are read on mount.

### S5: Handle through `bind:this`

`pause`, `resume`, `scrollTo`, `getAnchor` and `inspect` are exported functions; `paused` is a read-only getter exported from a `$derived`, so the bound value matches `LaneFlowHandle` and the runtime handle where they overlap.

### S6: Server rendering

On the server and in the first client render, the component renders `renderServerLayout` output for `serverCount` items (default 24; `0` turns it off): the CSS in a `<style>` element (injected as raw text because Svelte escapes text in `<style>`; the CSS comes from numbers and a sanitized id), the root attributes, and each cell with the `item` snippet. The flow id defaults to `$props.id()`, which Svelte keeps equal between server and client. After mount, the runtime starts with `hydrate: false` and `hydrated` removes the server markup in the same tick; Svelte reports no hydration mismatch and nothing moves.

### S7: Packaging rule for Svelte source packages

A package that ships Svelte components cannot be imported by plain Node: Node has no `svelte` export condition and cannot parse `.svelte` files. The packaging spec gets a Svelte rule: such a package ends its `exports` conditions with `svelte` and has no `default`; `publint --strict` and `attw --pack . --profile esm-only` still run and pass; the package shape test asserts the condition shape and compiles the packed `.svelte` entry with `svelte/compiler`; the clean-consumer smoke test checks the installed manifest, export targets and `svelte ^5` peer dependency instead of importing it. The size budget compiles the built `.svelte` files to a plain JavaScript entry with `svelte/compiler` during the build and measures that (2.1 kB gzip against the 3 kB budget).

### S8: Documentation track and live demo

Svelte becomes the fifth framework track with a quick start, guide (same outline as the other guides), API reference, compiled examples (a `svelte/compiler` test) and a live demo rendered on the server by `@astrojs/svelte` and hydrated in the browser. Shared pages with framework tabs (Drift, Impressions/scroll-to) gain a Svelte tab; `llms-svelte.txt`, the picker, the sidebar and the package docs/README targets include it.
