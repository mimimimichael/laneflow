# Design

## Context

The 2027 standard for npm libraries is an ESM-only package: `"type": "module"`, an `exports` map whose conditions list `types` first and `default` last, no top-level `main`, `module` or `types`, compiled JavaScript with `.d.ts` files, validated by `publint` and `arethetypeswrong --profile esm-only`. `require(esm)` works on all supported Node lines (Node 20 reached end of life in March 2026; the current lines are 22, 24 and 26), so dual CJS builds are no longer needed. npm's release standard is trusted publishing with provenance.

laneflow already matches the shape and runs `publint && attw --pack . --profile esm-only` per package in `pnpm check:packages`. The gaps are in what the check enforces.

## Decisions

### S1: Keep publint and attw, run publint strictly

`publint` and `attw --profile esm-only` remain the standard validation pair; the profile matches the ESM-only consensus. `publint` is changed to `--strict`, so its warnings (for example the missing `engines` field) fail the build like errors.

### S2: Declare `engines.node: ">=22.12.0"`

22.12 is the first Node line where `require()` can load ESM modules, which is what lets an ESM-only package be used from CommonJS. Node 20 is end of life. Raise the floor to Node 24 when Node 22 reaches end of life in April 2027.

### S3: The manifest and tarball contract is a unit test

A test (`scripts/package-shape.test.ts`) packs each package with `npm pack --dry-run --json`, like the existing packed-package end-to-end test, and asserts the contract on the packed `package.json` and file list: ESM-only shape and condition order, no top-level `main`, `module` or `types`, `sideEffects: false`, `files`, `license`, `repository.directory`, `homepage`, `bugs`, `publishConfig.access`, `engines.node`, every export target present in the tarball, only the intended files (`dist/`, `docs/`, `AGENTS.md`, `README.md`, `LICENSE`), and bindings depending on `@laneflow/core` with a caret range for the current minor rather than an exact pin.

Alternatives considered: `package-json-validator` or `eslint-plugin-package-json` (a new dependency, and the repository uses Biome); relying on publint alone (does not check `engines`, the file list, export targets or dependency ranges).

### S4: A clean-consumer smoke test on a Node matrix

A script packs the three packages, installs the tarballs and their peer dependencies into an empty temporary project, and `import()`s and `require()`s every public entry point, asserting that the expected exports are present. It runs in a new CI job on Node 22.12, 24 and 26, because static analysis cannot prove runtime `require(esm)` behaviour and the supported floor is 22.12.

Trade-off: about one to two minutes of CI time per run, and network access to install peers. The package shape test runs in the existing unit test job on every pull request.

### S5: Out of scope

Trusted-publisher setup and deleting the `NPM_TOKEN` fallback are already on the release todo list. Verifying published signatures with `npm audit signatures` after a release is a candidate follow-up, not part of this check.
