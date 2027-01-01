# Spec Delta

## ADDED Requirements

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
