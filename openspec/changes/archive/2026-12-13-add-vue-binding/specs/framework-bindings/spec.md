# Spec Delta

## ADDED Requirements

### Requirement: Vue binding
laneflow SHALL ship a Vue binding, `laneflow-vue`, built on the public runtime API, that supports Vue 3.5 and later.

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
