# Spec Delta

## ADDED Requirements

### Requirement: Framework registry
The framework tracks, their documentation pages and the packages that ship them SHALL come from one registry, and the tests SHALL fail when a binding package or a documentation track is missing from it or the registry names something that does not exist.

#### Scenario: Framework registry is complete
- **WHEN** a binding package or a framework documentation track exists that the registry does not list, or the registry lists a package, track, component or snippet folder that does not exist
- **THEN** a test fails and names the missing or unknown entry

### Requirement: An example in every guide section
Every section of the shared guide outline, every section except the last framework-specific one, SHALL show at least one code example: a fenced code block, a `<Code>` snippet or a `<Demo>`.

#### Scenario: Section without an example
- **WHEN** a guide section shared by all tracks contains no code example
- **THEN** the test fails and names the track and the section
