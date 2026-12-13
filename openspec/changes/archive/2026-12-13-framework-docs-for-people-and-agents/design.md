# Design

## Context

Starlight site with MDX pages and live demos. GitHub Pages serves it statically, so there is no content negotiation (`Accept: text/markdown`); Markdown has to be served as files.

## Decisions

### G1: Four parallel tracks

Each framework gets `quick start`, `guide` and `API reference` under its own path (`/js/`, `/react/`, `/vue/`, `/web-component/`). The guides follow the same outline, so a reader who switches frameworks finds the same section in the same place: setup, items and sizing, rendering items, loading more, replacing items, looping, drift and pausing, horizontal lanes, scrolling with the page, server rendering, accessibility, scroll to an item and back navigation, impressions, debugging, and what is specific to the framework. Each section states the behavior in full and links to the shared page for depth.

### G2: One option catalog

`docs/src/data/options.ts` describes every runtime option once (type, default, description, group, whether it is read only at start, its attribute for the element). It is typed as a record over the keys of `LaneFlowOptions`, `DriftOptions`, `ImpressionOptions` and `Announcements`, so a new option fails type checking until it is documented, and a removed option fails too. `<OptionTable framework=…>` renders it in each framework's spelling. Framework-specific members (React `children`, Vue slot and listeners, element methods and events, handles) are documented in their own reference.

### G3: Compiled examples

Complete examples are files in `docs/src/snippets/<framework>/` and appear in pages through `?raw` imports. TypeScript and TSX snippets are type checked by `tsc`; Vue snippets are compiled with `@vue/compiler-sfc` in a unit test. Short fragments inside prose (a single option) stay inline.

### G4: Synced framework tabs

Shared pages show examples in Starlight tabs with `syncKey="framework"`, so choosing React once shows React everywhere; the choice persists.

### G5: Markdown output after the build

A post-build script converts each built page's main content to GitHub-flavored Markdown (demos, scripts and decorations removed, tabs flattened into labeled sections, code blocks with their language), writes it next to the page (`/react/guide.md`), and adds `<link rel="alternate" type="text/markdown">` to the page's head. From the same Markdown it writes `llms.txt` (title, summary, sections with links and descriptions, per the llms.txt proposal), `llms-full.txt` and the per-framework bundles. Converting the built HTML instead of the MDX source means components such as option tables and tabs come out as their rendered content.

Alternative: the `starlight-llms-txt` plugin. It produces the `llms*.txt` files but no per-page Markdown, and the custom sets would duplicate the track structure; one script for both keeps the outputs consistent.

### G6: Docs in the packages

`scripts/package-docs.mjs` copies the Markdown of each package's track and the shared pages into `packages/<name>/docs/`, with an index, and each package has an `AGENTS.md` that points agents to `docs/` before the web. The release workflow builds the docs and runs the script before the packages are packed. The files are generated, not committed.

### G7: Repository `AGENTS.md`

Commands, layout of the repo, conventions (OpenSpec, traceability, changesets, English only), and how to run tests locally. `CLAUDE.md` imports it.
