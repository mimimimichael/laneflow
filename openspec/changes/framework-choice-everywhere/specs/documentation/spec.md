# Spec Delta

## MODIFIED Requirements

### Requirement: Navigation by framework
The documentation SHALL offer the framework choice as a top-level choice in the site header, chosen with a framework picker, instead of a top-level section per framework in the sidebar. The documentation navigation SHALL show one framework track at a time. Shared pages SHALL show the reader's framework, and the picker and the framework tabs on shared pages SHALL always show the same framework.

#### Scenario: Framework page
- **WHEN** a reader opens a framework's guide and picks another framework in the header picker
- **THEN** the navigation showed only the first framework's quick start, guide and API reference, the previous and next links stayed within that track, and the reader lands on the other framework's guide

#### Scenario: Shared page
- **WHEN** a reader who last visited a framework's pages opens a shared page, then picks a framework in the header picker or in the framework tabs
- **THEN** the navigation, the framework tabs and the live demos first show the framework visited, then all show the framework picked, also on the next shared page

### Requirement: Demos for common tasks
The documentation SHALL have a demos section with an overview and one page per task that people build with laneflow. Each page SHALL run its demo live and show the complete code of that same demo, in the framework the reader chose: plain JavaScript, React, Vue, Svelte or the Web Component. The live demo SHALL run the selected framework's code and the code shown SHALL be that code. The code SHALL be shown without a framework tab bar: only the chosen framework's code SHALL be visible. Demos SHALL use only documented options, work with a keyboard, and respect reduced motion. Their pictures SHALL come from the documentation site itself, and no picture SHALL show twice in one view of a flow of products or prints.

#### Scenario: Overview
- **WHEN** a reader opens the demos overview
- **THEN** it links every demo page of the navigation, and each of those pages shows a running flow and its code

#### Scenario: Demo follows the framework
- **WHEN** a reader picks React, Vue, Svelte or the Web Component on a demo page
- **THEN** the live demo runs that framework's implementation and the code section shows that framework's complete code, with no framework tabs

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

## ADDED Requirements

### Requirement: Every shared page follows the framework
Every shared page with framework-specific examples, except the demo pages, SHALL show the reader's framework in synced framework tabs. Demo pages SHALL show only the chosen framework's code, without tabs, following the framework picker. Framework-neutral explanations and core-only APIs (`computeLayout`, `createLayout`) MAY stay shared, with framework tabs showing how the same options reach each binding. Every synced framework tab set SHALL list every framework in the registry.

#### Scenario: Shared page shows the chosen framework
- **WHEN** a reader picks a framework and opens Accessibility, Server rendering, Layout, Looping, Drift or Tools
- **THEN** the framework-specific examples on that page show that framework's code, and the tabs list every framework

#### Scenario: Framework-neutral content stays shared
- **WHEN** a reader opens Concepts or Performance
- **THEN** the page shows the same framework-neutral content for every framework

#### Scenario: Live demo in every framework
- **WHEN** a reader picks any framework on a demo page
- **THEN** the live demo renders a working flow in that framework, and its code compiles or is type-checked
