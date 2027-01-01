# Spec Delta

## ADDED Requirements

### Requirement: Svelte binding
laneflow SHALL ship a Svelte binding, `@laneflow/svelte`, built on the public runtime API, that supports Svelte 5 and ships its component as `.svelte` source.

#### Scenario: Snippet content in visible cells
- **WHEN** the Svelte component renders a flow with an `item` snippet
- **THEN** the snippet renders each mounted item with its cell info, and only mounted items are rendered

#### Scenario: Svelte props change without a restart
- **WHEN** accessors and callbacks get new identities on every change, or object props such as `lanes` are passed inline with equal values
- **THEN** the component keeps its runtime and its mounted cells, and calls the latest accessor or callback

#### Scenario: Callback props
- **WHEN** the app passes `onEndReached`, `onImpression` or `onWarning` as props
- **THEN** they receive what the runtime callbacks receive, and a promise returned from `onEndReached` keeps the flow from requesting again until it settles

#### Scenario: Svelte handle
- **WHEN** the app calls `pause`, `resume`, reads `paused`, or calls `scrollTo`, `getAnchor` or `inspect` on the component bound with `bind:this`
- **THEN** they act on the flow as on the runtime handle

#### Scenario: Svelte server rendering
- **WHEN** the component is rendered with Svelte's server `render` and hydrated with `hydrate` in the browser
- **THEN** Svelte reports no hydration mismatch, and the server-rendered items keep their position, width and height within 1px when the runtime takes over

#### Scenario: Svelte unmount
- **WHEN** the component unmounts
- **THEN** unmounting destroys the runtime, unmounts every cell's Svelte component and leaves no cells behind

## MODIFIED Requirements

### Requirement: Bindings pass on what the app sets
The React, Vue and Svelte bindings SHALL pass every runtime option on. Optional accessors and callbacks SHALL reach the runtime only while the app sets them, also when they are added or removed after the start.

#### Scenario: No load handler
- **WHEN** a flow that ends within reach is rendered without a load handler, with `loop` but without `exhausted`
- **THEN** it is not marked busy, announces nothing, and warns that looping cannot start; once a handler is set, it is called

#### Scenario: Accessors added and removed later
- **WHEN** `rem`, `getExtra` and `getLabel` are set, changed or removed on a rendered flow
- **THEN** sizes and names of the visible items follow

#### Scenario: New runtime option
- **WHEN** an option is added to the runtime and its docs, but not to a binding
- **THEN** a test fails and names the option

### Requirement: Flows with their own server CSS
The React, Vue and Svelte bindings SHALL give each flow an identifier of its own when the app sets none, the same on the server and on the client.

#### Scenario: Two flows on one page
- **WHEN** two flows with different lane counts and no `id` are rendered on the server
- **THEN** each is laid out with its own lane count before scripts run
