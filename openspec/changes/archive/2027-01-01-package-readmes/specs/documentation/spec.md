# Spec Delta

## ADDED Requirements

### Requirement: Package READMEs on npm
Each published package's README SHALL be generated from the repository README, so the package page on npm shows the same introduction, features, demos, documentation links and license as the repository, together with the package's own npm badge, install command and quick start. Links and images SHALL be absolute, so they work outside the repository. A test SHALL fail while a committed package README differs from what the generator produces.

#### Scenario: Generated package README
- **WHEN** a package is packed for release
- **THEN** its README shows the hero image, its own npm badge, its own install command and quick start, and the shared sections with absolute links

#### Scenario: Repository README changes
- **WHEN** the repository README or a quick-start snippet changes
- **THEN** the test suite fails until the package READMEs are regenerated with `pnpm readme:package`
