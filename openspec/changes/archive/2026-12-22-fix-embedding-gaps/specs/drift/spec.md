# Spec Delta

## ADDED Requirements

### Requirement: Drift on a busy main thread
With the compositor engine, lanes SHALL stay filled while the main thread is blocked for less than one update interval (500 ms, or 250 ms with impression tracking), also without overscan.

#### Scenario: Blocked main thread
- **WHEN** lanes drift in opposite directions without overscan and impression tracking, and the main thread is blocked for 400 ms
- **THEN** no lane shows a hole
