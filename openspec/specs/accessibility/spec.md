# accessibility Specification

## Purpose

Defines the accessibility guarantees of the layout, so it can be used on public websites and not only on unattended screens.

## Requirements

### Requirement: Pause mechanism for motion
Any drift that lasts longer than five seconds SHALL be pausable by the user (WCAG 2.2.2). Hover and focus holds do not count as a pause mechanism. A ready-made, optional pause control SHALL be provided, and the pause state SHALL be available to custom controls. In development, the flow SHALL warn when drift runs without a known pause control, unless the app declares a custom control or no users.

#### Scenario: User pauses drift
- **WHEN** the user activates the pause control
- **THEN** drift stops and stays stopped until the user resumes it, regardless of the idle delay

#### Scenario: Drift without a pause control
- **GIVEN** a drifting flow with `drift.pauseControl` left at `'auto'` and no ready-made pause button created for it
- **WHEN** drift has moved for five seconds
- **THEN** a `no-pause-control` warning is reported once

#### Scenario: Declared custom control or no users
- **GIVEN** `drift.pauseControl` is `'custom'` or `'none'`
- **WHEN** drift moves for more than five seconds without a ready-made button
- **THEN** no `no-pause-control` warning is reported

#### Scenario: Ready-made button pattern
- **WHEN** the ready-made pause button is shown
- **THEN** its label says what it will do next, it has no `aria-pressed` attribute, and it is at least 24 by 24 CSS pixels

#### Scenario: Pause button after the feed
- **WHEN** the ready-made pause button is connected after the feed in document order
- **THEN** a `pause-control-after-feed` warning is reported

### Requirement: Keyboard access
Items SHALL be reachable with the keyboard in item order, following the documented key table, and the keyboard SHALL be able to leave the feed. Moving focus to an item SHALL pause drift and bring the item into view, outside the scroller's `scroll-padding`.

#### Scenario: Tabbing through items
- **WHEN** the user presses Tab repeatedly inside the layout
- **THEN** focus moves through items in item order and each focused item is scrolled into view

#### Scenario: Page keys move between items
- **WHEN** an item has focus and the user presses Page Down or Page Up
- **THEN** focus moves to the next or previous item

#### Scenario: Page keys inside an editable element
- **WHEN** focus is in an input, textarea, select or contenteditable element inside an item and the user presses Page Down or Page Up
- **THEN** the flow does not move focus and does not prevent the browser's default action

#### Scenario: Leaving the feed with Ctrl+End and Ctrl+Home
- **WHEN** focus is inside the feed and the user presses Ctrl+End or Ctrl+Home
- **THEN** focus moves to the first tab stop after the feed, or to the last tab stop before it

#### Scenario: One pass through a loop from the entry item
- **GIVEN** a looping flow with n items, entered with Tab on the item at index i
- **WHEN** the user keeps pressing Tab
- **THEN** focus visits n items in item order, starting at index i, and then leaves the feed

#### Scenario: Entering a loop backward
- **GIVEN** a looping flow entered with Shift+Tab from after the feed
- **WHEN** the user keeps pressing Shift+Tab
- **THEN** focus visits n items in reverse item order and then leaves the feed

#### Scenario: Focused item under a sticky header
- **GIVEN** a scroller with `scroll-padding-top` equal to a sticky header's height
- **WHEN** an item above the padded view receives focus
- **THEN** the item is scrolled to start below the padding

### Requirement: Reading order
The document order of items SHALL follow item order, not visual lane order.

#### Scenario: Screen reader reading order
- **WHEN** a screen reader reads the layout
- **THEN** items are announced in item order

### Requirement: Feed semantics
The layout SHALL expose feed semantics for infinite content, and SHALL indicate to assistive technology when more items are loading, including while the feed is still empty but may receive items.

#### Scenario: Loading more items
- **WHEN** a request for more items is pending
- **THEN** the layout is marked busy for assistive technology until the items arrive

#### Scenario: Empty feed waiting for its first items
- **GIVEN** a flow with no items that is not exhausted and can request items
- **WHEN** it is shown, on the server or in the browser
- **THEN** it is marked busy, and stays busy until items arrive or the source is exhausted

### Requirement: Repeated items are hidden from assistive technology
Repetitions created by looping SHALL be hidden from assistive technology and kept out of the tab order, so the same item is not announced or reached twice, but SHALL stay fully usable with a pointer.

#### Scenario: Looped repetition
- **WHEN** item 1 is shown again after item 500 by looping
- **THEN** the repetition is not exposed to assistive technology

#### Scenario: Clicking a repetition
- **GIVEN** a short looping catalog where item 1 and a repetition of it are both on screen
- **WHEN** the user clicks or taps a link inside the repetition
- **THEN** the link activates exactly as it does in the original

#### Scenario: Tab order skips repetitions
- **WHEN** focus moves with Tab through a looping flow that shows repetitions
- **THEN** no focusable element inside a hidden repetition receives focus

#### Scenario: Focus moves into a repetition by pointer
- **WHEN** a click moves focus into a repetition
- **THEN** that repetition is exposed instead of the other copy, so focus is never inside hidden content

### Requirement: Automated accessibility checks
The demo pages SHALL pass automated accessibility checks with no violations in real browsers.

#### Scenario: Accessibility test run
- **WHEN** the automated checks run against every demo page
- **THEN** they report zero violations

### Requirement: Focus recovery
When the item that has focus is removed, focus SHALL move to the item now at the same position, or to the last item, or to the feed when it is empty, and SHALL NOT fall to the page.

#### Scenario: Focused item filtered out
- **GIVEN** item 7 has focus
- **WHEN** the items are replaced and item 7 is no longer among them
- **THEN** the item now at index 6 receives focus

#### Scenario: All items removed
- **GIVEN** an item has focus
- **WHEN** the items are replaced with an empty list
- **THEN** the feed element receives focus

### Requirement: Reach for screen reader browse mode
The flow SHALL keep at least the next five items in reading order after the last visible item in the DOM, in addition to overscan, so a screen reader reading ahead without moving focus does not reach the end of the rendered content. A manual screen reader check SHALL be part of the 1.0 release checklist.

#### Scenario: Items after the visible area
- **GIVEN** a flow with more items than fit on screen and an overscan of 0
- **WHEN** it renders
- **THEN** the five items after the last visible item in item order are in the DOM

### Requirement: Item names
The flow SHALL accept a function that names each item, and SHALL expose the name as the article's accessible name on the client and in server-rendered markup.

#### Scenario: Labeled articles
- **GIVEN** `getLabel` returns the product title
- **WHEN** an item is rendered on the client or by the server renderer
- **THEN** its article has that title as its accessible name

### Requirement: Status announcements
The flow SHALL offer an optional polite live region that announces loading, loaded item counts, the end of the list and failed requests, with replaceable texts. It SHALL be off by default.

#### Scenario: Loading and loaded
- **GIVEN** announcements are on
- **WHEN** a request for more items starts and then 20 items arrive
- **THEN** the live region says that more items are loading and then that 20 items were loaded

#### Scenario: End of list and failure
- **GIVEN** announcements are on
- **WHEN** the source becomes exhausted, or a request fails
- **THEN** the live region says that the list has ended, or that items could not be loaded

#### Scenario: Off by default
- **WHEN** a flow is created without `announce`
- **THEN** it renders no live region

### Requirement: Zoom and text spacing
At 400 % zoom a vertical flow SHALL need scrolling in one direction only (WCAG 1.4.10), and extras that are given in rem SHALL grow with the root font size so enlarged text and WCAG text spacing are not clipped (1.4.4, 1.4.12).

#### Scenario: 400 % zoom
- **GIVEN** a vertical flow in a 320 CSS pixel wide viewport
- **WHEN** it renders
- **THEN** no cell extends past the viewport's width and the flow does not scroll horizontally

#### Scenario: Larger root font size
- **GIVEN** extras returned as `2 * rem`
- **WHEN** the root font size changes from 16 to 32 pixels
- **THEN** every cell's extra grows from 32 to 64 pixels and the first visible item stays in place

### Requirement: Focus inside shadow trees
Focus handling SHALL work the same when the flow is inside a shadow tree.

#### Scenario: Focused item scrolls away in a shadow tree
- **WHEN** an item in a shadow tree has focus and is scrolled out of view
- **THEN** it stays mounted and focused

#### Scenario: Focused item removed in a shadow tree
- **WHEN** the focused item in a shadow tree is removed from the items
- **THEN** the item now at its position has focus

#### Scenario: Leaving a feed in a shadow tree
- **WHEN** focus is in a feed that is the only focusable content of a shadow tree and the user presses Ctrl+End or Ctrl+Home
- **THEN** focus moves to the next or previous tab stop around the shadow host
