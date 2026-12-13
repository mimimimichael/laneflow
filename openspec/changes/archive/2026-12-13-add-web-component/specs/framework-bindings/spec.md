# Spec Delta

## ADDED Requirements

### Requirement: Web Component binding
laneflow SHALL ship a custom element in `laneflow/element`, built on the public runtime API, that works in plain HTML and in any framework that renders DOM elements.

#### Scenario: Explicit registration
- **WHEN** `laneflow/element` is imported without calling `defineLaneFlow`
- **THEN** no custom element is registered; after `defineLaneFlow()` the element `lane-flow` is registered, a second call with the same name returns the same class, and a custom name registers that name

#### Scenario: Element renders a flow
- **WHEN** a connected element gets `items`, `getKey`, `getAspectRatio` and `render`
- **THEN** it renders the same cells at the same positions as `createLaneFlow` with the same options

#### Scenario: Properties set before upgrade
- **WHEN** properties are set on the element before `defineLaneFlow` is called
- **THEN** the element uses them once it is upgraded

#### Scenario: Attributes configure scalar options
- **WHEN** scalar options are given as attributes, such as `lanes="3"`, `gap="8"`, `direction="horizontal"`, `loop` or `end-threshold="2"`, and an attribute changes later
- **THEN** the flow uses them, and the change reaches the runtime without a restart

#### Scenario: Batched updates without restart
- **WHEN** several properties change in one task, accessors and callbacks get new identities, or object options are set again with equal values
- **THEN** the runtime gets at most one update for that task, keeps its mounted cells, and calls the latest accessor or callback

#### Scenario: Load requests as events
- **WHEN** the flow nears its end and a `laneflow-end-reached` listener calls `waitUntil` with a promise that rejects
- **THEN** the event carries an abort signal, no new request fires while the promise is pending, and after the rejection the next request may fire

#### Scenario: Impressions and warnings as events
- **WHEN** an item is seen long enough, or the runtime warns
- **THEN** the element dispatches `laneflow-impression` or `laneflow-warning`; a warning whose event is cancelled does not reach the console

#### Scenario: Imperative handle on the element
- **WHEN** an app calls `pause`, `resume`, `scrollToItem` or `getAnchor` on the element, or passes the element to `createPauseButton`
- **THEN** they act on the flow as on the runtime handle, and the pause button counts as the flow's pause control

#### Scenario: Removal and reconnection
- **WHEN** the element is removed from the document, and later connected again or moved within the page
- **THEN** removal destroys the flow and its listeners, and the flow comes back at the reading position it had

#### Scenario: Light DOM
- **WHEN** the element renders cells
- **THEN** the cells are children in the light DOM, without a shadow root, and page CSS applies to them

#### Scenario: Server-rendered element
- **WHEN** a page contains the output of `renderToHtml` with `tagName: 'lane-flow'` and the element starts with the same items and options
- **THEN** it takes over the server cells, which keep their position, width and height within 1px
