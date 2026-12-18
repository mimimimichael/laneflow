# documentation Specification

## Purpose

Defines what the documentation covers for people, per framework, and how it is made available to coding agents and inside the published packages.

## Requirements

### Requirement: Complete documentation per framework
The documentation SHALL describe every feature for each supported way of using laneflow (plain JavaScript, React, Vue, Web Component) with that framework's code, in a quick start, a guide and an API reference, so a reader never needs another framework's pages.

#### Scenario: Same guide outline in every track
- **WHEN** the guides of the four tracks are compared
- **THEN** they contain the same sections in the same order

#### Scenario: Every option in every reference
- **WHEN** an option is added to or removed from the runtime's options
- **THEN** type checking fails until the option catalog matches, and every framework's API reference lists the catalog's options in that framework's spelling

### Requirement: Examples that compile
Complete examples in the documentation SHALL be type checked or compiled by the test suite.

#### Scenario: Broken example
- **WHEN** a complete example uses an option or API that does not exist
- **THEN** the test suite fails

### Requirement: Documentation for agents
The documentation SHALL be available as Markdown for coding agents: a Markdown version of every page, an `llms.txt` index, the full documentation in one file, and one file per framework.

#### Scenario: Markdown mirror of a page
- **WHEN** an agent fetches a page's URL with `.md`, or follows the page's `alternate` link of type `text/markdown`
- **THEN** it gets the page's content as Markdown, with code blocks and tables and without demos or navigation

#### Scenario: llms.txt
- **WHEN** an agent fetches `llms.txt`
- **THEN** it gets a Markdown index in the llms.txt format that links every page's Markdown version with a description, and the full and per-framework files

### Requirement: Documentation in the packages
Each published package SHALL contain the Markdown documentation of its framework and an `AGENTS.md` that points to it, so agents read the documentation of the installed version.

#### Scenario: Installed package
- **WHEN** a package is packed for release
- **THEN** it contains `AGENTS.md` and a `docs/` folder with an index and the pages of its track and the shared pages

### Requirement: Navigation by framework
The documentation navigation SHALL show one framework track at a time, chosen with a framework picker, instead of a top-level section per framework. Shared pages SHALL show the reader's framework, and the picker and the framework tabs on shared pages SHALL always show the same framework.

#### Scenario: Framework page
- **WHEN** a reader opens a framework's guide and picks another framework
- **THEN** the navigation showed only the first framework's quick start, guide and API reference, the previous and next links stayed within that track, and the reader lands on the other framework's guide

#### Scenario: Shared page
- **WHEN** a reader who last visited a framework's pages opens a shared page, then picks a framework in the picker or in the framework tabs
- **THEN** the navigation and the tabs first show the framework visited, then both show the framework picked, also on the next shared page
