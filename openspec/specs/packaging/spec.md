# packaging Specification

## Purpose

Defines the shape of the published packages and the checks that enforce it.

## Requirements

### Requirement: ESM-only package manifest
Each published package SHALL be ESM-only: `"type": "module"`, an `exports` map with `types` first and `default` last, and no top-level `main`, `module` or `types` fields. It SHALL declare `sideEffects: false`, `license`, `repository` with `directory`, `homepage`, `bugs`, `publishConfig.access: "public"` and `engines.node` at or above Node 22.12.

#### Scenario: Packed manifest
- **WHEN** a package is packed for release
- **THEN** its `package.json` has the ESM-only shape, the required metadata fields and `engines.node`

#### Scenario: Export targets
- **WHEN** a package is packed for release
- **THEN** every target in its `exports` map exists in the tarball

### Requirement: Packed package contents
A packed package SHALL contain its built entries, `docs/`, `AGENTS.md`, `README.md` and `LICENSE`, and no source or test files.

#### Scenario: Tarball contents
- **WHEN** a package is packed for release
- **THEN** the tarball holds only the intended files

### Requirement: Binding dependency range
A binding package SHALL depend on `@laneflow/core` with a caret range for the current minor version, not an exact version.

#### Scenario: Binding dependency range
- **WHEN** a binding is packed for release
- **THEN** its `@laneflow/core` dependency is a caret range for the current minor version

### Requirement: Package shape check in continuous integration
Continuous integration SHALL run `publint --strict` and `attw --pack . --profile esm-only` on every package and SHALL fail on warnings or errors.

#### Scenario: Lint and types of the packed package
- **WHEN** the package shape check runs on a package
- **THEN** publint reports no warnings or errors and attw reports no problems for the ESM-only profile

### Requirement: Clean-consumer smoke test
Continuous integration SHALL install the packed tarballs into an empty project on every supported Node line and import and require every public entry point.

#### Scenario: Clean consumer
- **GIVEN** the packed tarballs of the three packages
- **WHEN** the smoke test runs on Node 22.12, 24 and 26
- **THEN** every public entry point resolves with `import()` and with `require()` and exposes its expected exports
