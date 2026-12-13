# infinite-loading Specification

## Purpose

Defines how the layout asks the host application for more items as the user or drift approaches the end of the loaded items.

## Requirements

### Requirement: Request more items near the end
When the viewport comes within a configurable threshold of the end of the loaded items, the layout SHALL request more items from the host application.

#### Scenario: Approaching the end
- **GIVEN** a threshold of one viewport
- **WHEN** the end of the loaded items is less than one viewport away
- **THEN** a request for more items is made

### Requirement: Exactly one request per end
A request SHALL be made at most once per reached end; no further request SHALL be made until new items arrive or the host signals that loading failed.

#### Scenario: Scrolling back and forth near the end
- **WHEN** the user scrolls back and forth around the threshold while a request is pending
- **THEN** only one request is made

#### Scenario: Leaving the end
- **WHEN** the end leaves the viewport after a request
- **THEN** no additional request is made

### Requirement: Exhausted source
The host application SHALL be able to signal that no more items exist; after that no further requests SHALL be made, and looping takes over if enabled.

#### Scenario: Last page loaded
- **WHEN** the host signals that the source is exhausted
- **THEN** no more requests are made

### Requirement: Replacing items
The host application SHALL be able to replace the items with a list that is not an extension of the current one (filter, sort, edits, deletes, insertions). The first visible item SHALL keep its position in the viewport if an item with its key still exists; otherwise the flow SHALL show the start of the new items. Items whose key and object are unchanged SHALL not be rendered again.

#### Scenario: Filter keeps the visible item
- **GIVEN** item "p-240" is the first visible item
- **WHEN** the items are replaced by a filtered list that still contains "p-240"
- **THEN** "p-240" is still the first visible item at the same position in the viewport

#### Scenario: Filter removes the visible item
- **WHEN** the items are replaced by a list that does not contain the first visible item
- **THEN** the flow shows the start of the new items

#### Scenario: Edit while looping
- **GIVEN** a looping flow
- **WHEN** the CMS changes one item that is not visible
- **THEN** no visible item moves

#### Scenario: Emptied list
- **WHEN** the items are replaced by an empty list
- **THEN** no cell remains and no error occurs

### Requirement: Stale requests
Each request for more items SHALL carry a cancellation signal that is triggered when the items are replaced or the flow is destroyed. The completion of a cancelled request SHALL NOT change the flow's loading state.

#### Scenario: Filter during a pending request
- **GIVEN** a request for page 3 is pending
- **WHEN** the items are replaced by a filtered list
- **THEN** the request's signal is aborted, and the flow may request more items for the new list

#### Scenario: Destroyed during a request
- **WHEN** the flow is destroyed while a request is pending
- **THEN** the request's signal is aborted
