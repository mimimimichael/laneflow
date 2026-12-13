# Spec Delta

## MODIFIED Requirements

### Requirement: Bundle size
Every continuous integration run SHALL report the minified and gzipped size of each package. The build SHALL fail only above a generous ceiling: 13 kB for the core and runtime together, 3 kB for each framework binding. Packages SHALL have no runtime dependencies.

#### Scenario: Size report
- **WHEN** the packages are built in continuous integration
- **THEN** the run shows the size of each package

#### Scenario: Outlier
- **WHEN** a change pushes a package above its ceiling, or declares a runtime dependency
- **THEN** the build fails
