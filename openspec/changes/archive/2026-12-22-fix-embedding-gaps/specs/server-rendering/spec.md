# Spec Delta

## ADDED Requirements

### Requirement: Server output on right-to-left pages
Server-rendered items SHALL be at the same positions as the runtime puts them when the page or an ancestor sets `dir="rtl"`.

#### Scenario: Takeover on a right-to-left page
- **WHEN** the runtime takes over server-rendered cells on a right-to-left page, with either lane direction
- **THEN** no cell moves
