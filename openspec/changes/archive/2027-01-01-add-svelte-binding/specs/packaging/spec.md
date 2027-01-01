# Spec Delta

## MODIFIED Requirements

### Requirement: ESM-only package manifest
Each published package SHALL be ESM-only: `"type": "module"`, an `exports` map with `types` first, and no top-level `main`, `module` or `types` fields. It SHALL end its conditions with `default`, except a package that ships Svelte source, which SHALL end with `svelte` and have no `default`. It SHALL declare `sideEffects: false`, `license`, `repository` with `directory`, `homepage`, `bugs`, `publishConfig.access: "public"` and `engines.node` at or above Node 22.12.

#### Scenario: Packed manifest
- **WHEN** a package is packed for release
- **THEN** its `package.json` has the ESM-only shape, the required metadata fields and `engines.node`

#### Scenario: Export targets
- **WHEN** a package is packed for release
- **THEN** every target in its `exports` map exists in the tarball

#### Scenario: Svelte source package
- **WHEN** a package that ships Svelte components is packed for release
- **THEN** its `exports` conditions start with `types`, end with `svelte` and have no `default`, its `svelte` target compiles with `svelte/compiler`, and it declares `svelte ^5` as a peer dependency

### Requirement: Clean-consumer smoke test
Continuous integration SHALL install the packed tarballs into an empty project on every supported Node line and import and require every public entry point that ships plain JavaScript. A package that ships Svelte source SHALL instead be checked by its manifest, export targets and peer dependency.

#### Scenario: Clean consumer
- **GIVEN** the packed tarballs of the packages
- **WHEN** the smoke test runs on Node 22.12, 24 and 26
- **THEN** every plain-JavaScript entry point resolves with `import()` and with `require()` and exposes its expected exports, and the Svelte package installs with its `svelte` export condition, files and peer dependency
