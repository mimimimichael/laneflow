# Proposal

## Why

The repository README introduces laneflow with an animated hero, a quick start per framework, features, demos and documentation links. The package READMEs, which npm shows as the package pages, are a few lines and links, so people who find a package on npm see much less than people who find the repository. The package descriptions are one short phrase.

## What Changes

- Each package README is generated from the repository README: the same hero picture, introduction, features, demos, documentation table, packages, status, contributing and license, with absolute links and images that work on npm.
- Per package, the README shows the package's own name, npm badge, install command and quick start: plain JavaScript and the web component for `@laneflow/core`, React for `@laneflow/react`, Vue for `@laneflow/vue`. It also keeps the note that the package ships its docs and `AGENTS.md`.
- The `description` of each package says in one sentence what the package is, sharing the repository tagline.
- `pnpm readme:package` regenerates the files; a unit test fails when a committed README differs from the generated one.

## Capabilities

### Modified Capabilities

- `documentation`: package READMEs on npm come from the repository README.

## Impact

- `scripts/package-readme.mjs`, the three `packages/*/README.md`, the package `description` fields, `CONTRIBUTING.md`, tests and the traceability map.
