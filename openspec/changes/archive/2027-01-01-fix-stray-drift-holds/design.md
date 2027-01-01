# Design

## Context

Drift treats every call to `hold(reason, false)` as the end of a user interaction and settles: it sets `restUntil` to now plus the idle delay. The flow binds `pointerup` and `pointercancel` on `window`, because a press that starts on the flow can end outside it, and passes every one of those events on as the end of the `pointer` hold. So a click anywhere on the page restarts the idle delay of every flow. The same happens when a `pointerleave` or `focusout` arrives without a matching active hold.

## Decisions

### D1: A hold that was not active is not an interaction

`drift.hold(reason, active, now)` settles only when `active` is true (the event is input) or when the reason was in the active holds (a hold ended). Releasing a reason that was not held leaves `restUntil` and the anchors untouched.

### D2: The flow ignores releases it did not start

`release` returns early when `pressed` is false, before ending the pointer hold. `pressed` is set only by `pointerdown` on the flow root, so a release elsewhere no longer reaches drift at all, nor does it wake the frame loop or renew compositor animations.

### D3: Out of scope

Which interactions count as input is unchanged: a press with holds turned off (`maxHold: 0`) still pauses for the idle delay.
