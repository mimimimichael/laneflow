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
