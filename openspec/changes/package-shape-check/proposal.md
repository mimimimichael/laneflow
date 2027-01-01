# Proposal

## Why

The packages are published to npm now, and their shape is part of what users install. Continuous integration already runs `publint` and `arethetypeswrong --profile esm-only` on every package, and the release workflow publishes with provenance. The check leaves gaps:

- `publint` runs without `--strict`, so its warnings do not fail the build.
- No package declares `engines.node`, although ESM-only packages rely on `require(esm)` from Node 22.12 on and Node 20 is end of life.
- Nothing verifies the packed tarball itself: that every export target exists, that only the intended files are packed, that a binding's dependency on `@laneflow/core` is a range and not an exact pin (0.1.0 shipped an exact `0.1.0`), or that the packed packages can be imported and required from a clean project on the supported Node lines.

The 2027 consensus for a library package is ESM-only: `"type": "module"`, an `exports` map with `types` first and `default` last, no top-level `main`, `module` or `types`, validated by `publint` and `attw --profile esm-only`, with `engines.node` declared and trusted publishing with provenance at release. laneflow matches that shape; the checks do not yet enforce all of it.

## What Changes

- Add `engines.node` (`>=22.12.0`) to the three package manifests.
- Run `publint --strict` in the package check, so warnings fail like errors.
- Add a package shape test over the packed tarballs: manifest contract (ESM-only, exports condition order, no legacy fields, metadata fields, `engines`, binding dependency ranges), export targets exist in the tarball, tarball contents (`dist/`, `docs/`, `AGENTS.md`, `README.md`, `LICENSE`; no source or test files).
- Add a clean-consumer smoke test in CI on Node 22.12, 24 and 26: install the packed tarballs into an empty project and `import()` and `require()` every public entry point, checking the expected exports.
- Keep the checks in `pnpm check:packages`, which runs on every pull request and before packing in the release workflow.

## Capabilities

### New Capabilities

- `packaging`: the shape of the published packages and the checks that enforce it.

## Impact

- The three package manifests (`engines`), package check scripts, a new script and test under `scripts/`, the CI workflow (one new job with a Node matrix), a changeset and the traceability map.

Out of scope: trusted-publisher setup and removing the `NPM_TOKEN` fallback (on the release todo list), and post-publish signature verification with `npm audit signatures` (candidate follow-up).
