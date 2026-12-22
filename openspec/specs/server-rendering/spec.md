# server-rendering Specification

## Purpose

Defines how a flow renders on the server so that the first screen of items is in the HTML, correctly laid out before any JavaScript runs.

## Requirements

### Requirement: First items in server HTML
When rendered on the server, the flow SHALL include the first items (a configurable count) in the HTML, in item order, with their full content.

#### Scenario: Crawler without JavaScript
- **WHEN** a client without JavaScript requests a page containing a flow
- **THEN** the HTML contains the first items with their content and links

### Requirement: Exact layout without JavaScript
Server-rendered items SHALL be positioned for every configured lane count using CSS alone, so the browser shows the correct layout for the actual container size before scripts run.

#### Scenario: Unknown container size on the server
- **GIVEN** breakpoints for 2, 3 and 4 lanes
- **WHEN** the server HTML is shown in a container that fits 3 lanes, with JavaScript disabled
- **THEN** items appear in the 3-lane layout at the same positions the client runtime would compute

### Requirement: Hydration without layout shift
When the client runtime takes over server-rendered items, no item SHALL change position or size, and the browser SHALL report no layout shift.

#### Scenario: Hydration
- **WHEN** the runtime hydrates a server-rendered flow
- **THEN** every server-rendered item keeps its position and size within one device pixel

#### Scenario: Layout Instability
- **WHEN** the runtime takes over server-rendered items in a browser that reports layout shifts
- **THEN** the reported layout shift is zero

### Requirement: Server rendering without motion
Server-rendered output SHALL be static; drift, looping and loading SHALL start only once the client runtime is active.

#### Scenario: Drift configured
- **GIVEN** a flow with drift enabled
- **WHEN** the page is shown before scripts run
- **THEN** no lane moves

### Requirement: Takeover of server items
When the client runtime takes over server-rendered items, it SHALL pass each of them to the item renderer once, marked as hydrating, so that behavior can be attached without replacing the markup. A server item whose identity does not match the client's item at the same position SHALL be replaced by a freshly rendered one, with a development warning.

#### Scenario: Attaching listeners
- **WHEN** the runtime takes over 16 server-rendered items
- **THEN** the renderer is called once for each of them, marked as hydrating, and the elements stay in the document

#### Scenario: Changed data
- **GIVEN** the server rendered item "p-3" at position 3
- **WHEN** the client's item at position 3 is "p-9"
- **THEN** the server element is replaced by a rendered "p-9" and a development warning names the mismatch

### Requirement: Server output on right-to-left pages
Server-rendered items SHALL be at the same positions as the runtime puts them when the page or an ancestor sets `dir="rtl"`.

#### Scenario: Takeover on a right-to-left page
- **WHEN** the runtime takes over server-rendered cells on a right-to-left page, with either lane direction
- **THEN** no cell moves
