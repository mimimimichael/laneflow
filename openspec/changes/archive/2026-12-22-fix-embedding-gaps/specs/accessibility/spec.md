# Spec Delta

## ADDED Requirements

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
