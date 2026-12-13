# Proposal

## Why

People open the page of their framework and stay there. Today the full feature description lives in the plain JavaScript pages, and the framework pages only explain what differs, so a React or Vue developer has to translate. The maintainer asked for documentation that is complete for each framework, accepting redundancy, and for documentation prepared for coding agents.

## What Changes

- One complete path per framework (plain JavaScript, React, Vue, Web Component): quick start, a guide covering every feature with that framework's code, and an API reference.
- One option catalog as the single source for every reference table, rendered in each framework's spelling (property, prop, kebab-case prop, attribute). A test keeps the catalog complete against the runtime's option types.
- Complete examples live in snippet files that are type checked (TypeScript, TSX) or compiled (Vue single-file components) in the test suite.
- Shared pages (concepts, layout, looping, drift, server rendering, accessibility, tools, performance) keep the behavior description once; their examples get framework tabs that stay in sync across the site.
- For agents: a Markdown mirror of every page at the same URL with `.md`, advertised in each page's head; `llms.txt` (index), `llms-full.txt` (everything) and one bundle per framework (`llms-js.txt`, `llms-react.txt`, `llms-vue.txt`, `llms-web-component.txt`); a page that explains these files.
- Each npm package ships the Markdown docs for its framework and an `AGENTS.md`, so agents read the docs of the installed version offline.
- The repository gets an `AGENTS.md` for agents that work on laneflow itself.

## Capabilities

### New Capabilities

- `documentation`: structure and guarantees of the docs for people and agents.

## Impact

- Docs site: new page tree, sidebar, components for option tables and tabs, a post-build step for Markdown output.
- Packages: `docs/` and `AGENTS.md` in the published files, README per package.
- Release workflow: builds the docs before packing, so the packages carry them.
