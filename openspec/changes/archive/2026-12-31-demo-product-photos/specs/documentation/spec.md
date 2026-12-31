# Spec Delta

## MODIFIED Requirements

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
