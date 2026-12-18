# Spec Delta

## ADDED Requirements

### Requirement: Navigation by framework
The documentation navigation SHALL show one framework track at a time, chosen with a framework picker, instead of a top-level section per framework. Shared pages SHALL show the reader's framework, and the picker and the framework tabs on shared pages SHALL always show the same framework.

#### Scenario: Framework page
- **WHEN** a reader opens a framework's guide and picks another framework
- **THEN** the navigation showed only the first framework's quick start, guide and API reference, the previous and next links stayed within that track, and the reader lands on the other framework's guide

#### Scenario: Shared page
- **WHEN** a reader who last visited a framework's pages opens a shared page, then picks a framework in the picker or in the framework tabs
- **THEN** the navigation and the tabs first show the framework visited, then both show the framework picked, also on the next shared page
