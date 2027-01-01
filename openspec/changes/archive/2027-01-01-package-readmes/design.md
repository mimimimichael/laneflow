# Design

## Context

npm shows a package's `README.md` as its page and its `description` in search and under the package name. The three package READMEs were short link lists; the repository README has the introduction, quick start and links people need.

## Decisions

### R1: Generated from the repository README

A script (`scripts/package-readme.mjs`) reads `README.md` and writes `packages/*/README.md`. The shared sections (introduction, features, demos, documentation, packages, status, contributing, license) are taken from the repository README verbatim; the header, install command and quick start are per package. The generated files are committed, because npm and GitHub show them from the package folders, and a test compares them with the generator's output.

Alternatives considered: hand-written package READMEs (three copies that drift from the repository README); one shared README for all packages (a React user would read the Vue quick start, and the install command would not be theirs).

### R2: Links and images that work on npm

On npm the README is not in the repository, so relative links and the hero's relative path break. The generator makes links to repository files absolute, points the hero at `raw.githubusercontent.com`, and links the npm badge to the package.

### R3: The quick start comes from the snippets

The quick start code blocks are read from `docs/src/snippets`, the same files the repository README and the docs quote, with the `<!-- snippet: -->` marker. `scripts/snippets.test.ts` checks the package READMEs like the repository README, so a code example cannot drift.

### R4: One-sentence package descriptions

The `description` field is shown in npm search and under the package name. Each now shares the repository tagline and adds what the package is.
