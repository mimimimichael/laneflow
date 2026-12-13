# Spec Delta

## ADDED Requirements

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
