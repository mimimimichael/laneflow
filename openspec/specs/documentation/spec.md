# documentation Specification

## Purpose

Defines what the documentation covers for people, per framework, and how it is made available to coding agents and inside the published packages.

## Requirements

### Requirement: Complete documentation per framework
The documentation SHALL describe every feature for each supported way of using laneflow (plain JavaScript, React, Vue, Svelte, Web Component) with that framework's code, in a quick start, a guide and an API reference, so a reader never needs another framework's pages.

#### Scenario: Same guide outline in every track
- **WHEN** the guides of the five tracks are compared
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

### Requirement: Demos for common tasks
The documentation SHALL have a demos section with an overview and one page per task that people build with laneflow. Each page SHALL run its demo live and show the complete code of that same demo. Demos SHALL use only documented options, work with a keyboard, and respect reduced motion. Their pictures SHALL come from the documentation site itself, and no picture SHALL show twice in one view of a flow of products or prints.

#### Scenario: Overview
- **WHEN** a reader opens the demos overview
- **THEN** it links every demo page of the navigation, and each of those pages shows a running flow and its code

#### Scenario: Details on click
- **WHEN** a reader points at a product in the details demo, and then clicks it or presses Enter on it
- **THEN** pointing opens nothing, the click opens a panel inside the flow without moving any other item, and Escape, the close button or a click elsewhere closes it

#### Scenario: Filter and sort
- **WHEN** a reader picks a category or an order
- **THEN** the flow shows only matching products in that order from the start

#### Scenario: Lightbox and wall in step
- **WHEN** a reader pages through the lightbox to a picture outside the view and closes it
- **THEN** the wall shows that picture and focus is on it

#### Scenario: Live content in a feed
- **WHEN** a deal with a running clock is in view next to products and quotes
- **THEN** its clock runs, and every text tile shows its whole text

#### Scenario: Marquee
- **WHEN** the logo rows run and the reader presses the pause button
- **THEN** the rows ran in opposite directions and now stand still

#### Scenario: Shop window
- **WHEN** someone touches a product on the running screen and leaves
- **THEN** the lanes stop and the details show, and after a while without a touch the details close and the lanes run again

#### Scenario: Pictures in the demos
- **WHEN** a reader scrolls through a demo with products or prints
- **THEN** every picture comes from the documentation site, and none is in view twice

### Requirement: Package READMEs on npm
Each published package's README SHALL be generated from the repository README, so the package page on npm shows the same introduction, features, demos, documentation links and license as the repository, together with the package's own npm badge, install command and quick start. Links and images SHALL be absolute, so they work outside the repository. A test SHALL fail while a committed package README differs from what the generator produces.

#### Scenario: Generated package README
- **WHEN** a package is packed for release
- **THEN** its README shows the hero image, its own npm badge, its own install command and quick start, and the shared sections with absolute links

#### Scenario: Repository README changes
- **WHEN** the repository README or a quick-start snippet changes
- **THEN** the test suite fails until the package READMEs are regenerated with `pnpm readme:package`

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
