# Tasks

## 1. Manifest and tool settings

- [x] 1.1 Add `engines.node: ">=22.12.0"` to `packages/{core,react,vue}/package.json`; changeset
- [x] 1.2 Change `check:package` in each package to `publint --strict && attw --pack . --profile esm-only`

## 2. Shape checks

- [x] 2.1 `scripts/package-shape.test.ts`: packed manifest contract, export targets, tarball contents, binding dependency range
- [x] 2.2 `scripts/package-smoke.mjs`: pack, install into an empty project, import and require every public entry
- [x] 2.3 CI job `package-shape` with Node 22.12, 24 and 26 running the smoke test after `pnpm build`
- [x] 2.4 Traceability map, docs (`CONTRIBUTING.md` checks list), archive the change
