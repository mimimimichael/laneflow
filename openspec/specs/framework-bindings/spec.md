# framework-bindings Specification

## Purpose

Defines the layering that keeps the layout framework-agnostic, so thin bindings for common UI frameworks can be built on one shared core.

## Requirements

### Requirement: Framework-agnostic core
The layout computation SHALL be usable without any UI framework and without a DOM, taking item data and container size as input and returning positions as output.

#### Scenario: Layout in a non-browser environment
- **WHEN** the layout is computed in a plain JavaScript runtime with no DOM
- **THEN** it returns item positions without errors

### Requirement: Framework-agnostic runtime
All browser behavior (scrolling, drift, resize handling, virtualization, focus and accessibility handling) SHALL be usable from plain JavaScript without a UI framework.

#### Scenario: Vanilla usage
- **WHEN** a page without any UI framework creates a layout on a container element
- **THEN** scrolling, drift, looping and infinite loading work as specified

### Requirement: Thin bindings
Bindings for common UI frameworks SHALL be buildable on top of the public runtime API alone, without changes to the core or the runtime.

#### Scenario: Adding a new binding
- **WHEN** a binding for another framework is written
- **THEN** it uses only the public runtime API and needs no changes in core or runtime

### Requirement: React binding in v1
v1 SHALL ship a React binding built on the public runtime API that supports React 18 and React 19.

#### Scenario: Supported React versions
- **WHEN** the binding's test suite runs against React 18 and against React 19
- **THEN** all tests pass on both versions

#### Scenario: React strict mode
- **WHEN** the React binding is rendered in strict mode
- **THEN** it behaves identically to non-strict mode, without duplicated listeners or animation loops

#### Scenario: React server rendering
- **WHEN** the React binding is rendered with `renderToString` and hydrated with `hydrateRoot`, on React 18 and React 19
- **THEN** React reports no hydration mismatch, and the server-rendered items keep their position, width and height within 1px when the runtime takes over

#### Scenario: Remounts do not repeat load requests
- **WHEN** the binding is remounted (strict mode, Fast Refresh) while `onEndReached` is pending for the same `items`
- **THEN** `onEndReached` is not called a second time for those items; after a rejection it may be called again

#### Scenario: Props change without a restart
- **WHEN** accessors and callbacks get new identities on every render, or object props such as `lanes` are passed inline with equal values
- **THEN** the binding keeps its runtime and its mounted cells, and calls the latest accessor or callback

### Requirement: Framework-owned server markup
The runtime SHALL accept `hydrate: false`, so that bindings whose framework owns the server-rendered markup can let the framework remove it while the runtime renders its own content.

#### Scenario: Framework removes its own server markup
- **WHEN** `createLaneFlow` is called with `hydrate: false` on a root that still contains server-rendered content
- **THEN** the runtime leaves that content untouched and renders into a content element of its own

### Requirement: Web Component binding
laneflow SHALL ship a custom element in `@laneflow/core/element`, built on the public runtime API, that works in plain HTML and in any framework that renders DOM elements.

#### Scenario: Explicit registration
- **WHEN** `@laneflow/core/element` is imported without calling `defineLaneFlow`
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

### Requirement: Vue binding
laneflow SHALL ship a Vue binding, `@laneflow/vue`, built on the public runtime API, that supports Vue 3.5 and later.

#### Scenario: Slot content in visible cells
- **WHEN** the Vue component renders a flow with a default slot
- **THEN** the slot renders each mounted item with its cell info, and only mounted items are rendered

#### Scenario: Vue props change without a restart
- **WHEN** accessors and listeners get new identities on every render, or object props such as `lanes` are passed inline with equal values
- **THEN** the component keeps its runtime and its mounted cells, and calls the latest accessor or listener

#### Scenario: Listeners for callbacks
- **WHEN** the app listens with `@end-reached`, `@impression` or `@warning`
- **THEN** the listeners receive what the runtime callbacks receive, and a promise returned from `@end-reached` keeps the flow from requesting again until it settles

#### Scenario: Vue exposed handle
- **WHEN** the app calls `pause`, `resume`, `scrollTo`, `getAnchor` or `inspect` through a template ref
- **THEN** they act on the flow as on the runtime handle

#### Scenario: Vue server rendering
- **WHEN** the component is rendered with Vue's `renderToString` and hydrated with `createSSRApp`
- **THEN** Vue reports no hydration mismatch, and the server-rendered items keep their position, width and height within 1px when the runtime takes over

#### Scenario: Vue unmount
- **WHEN** the component unmounts, or is deactivated by `KeepAlive` and activated again while an end request is pending
- **THEN** unmounting destroys the runtime and leaves no cells behind; after reactivation the flow is back at its reading position and the pending request is not repeated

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

### Requirement: Web Component option parity
The `<lane-flow>` element SHALL support every runtime option as a property with the same name, SHALL accept as attributes exactly the options the option catalog marks as attributes, and SHALL compare by value and read only at start exactly the options the catalog marks as such.

#### Scenario: Every option is a property
- **WHEN** an option is added to the runtime and its catalog entry
- **THEN** the element parity test fails and names the option until the element supports it as a property

#### Scenario: Attributes match the catalog
- **WHEN** the catalog marks an option as an attribute, or stops marking one
- **THEN** the element parity test fails and names the attribute until the element's attribute map matches the catalog

#### Scenario: Value and start-only options
- **WHEN** the catalog marks an option as compared by value or as read only at start
- **THEN** the element parity test fails until the element treats the option the same way

### Requirement: Bindings expose the runtime handle
The React, Vue, Svelte and Web Component bindings SHALL expose every member of the runtime handle that the option catalog does not mark as plain-JavaScript-only; the Web Component exposes `scrollTo` as `scrollToItem`.

#### Scenario: New handle member
- **WHEN** a member is added to the runtime handle and its catalog entry
- **THEN** type checking or the binding parity test fails and names the binding and member until React, Vue, Svelte and the element expose it
