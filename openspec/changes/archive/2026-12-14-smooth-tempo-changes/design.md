# Design

## D1: Tempo, not phase

Drift follows music by tempo: the app turns beats per minute into a speed. Locking motion to the beat phase would need a beat clock as input, and every user interaction, pause and ease-in would shift the phase; it only pays off for event visuals. "One item per beat" needs equal item sizes, which a masonry layout does not have. The maintainer chose the helper and the recipe; phase sync can come later as its own option without changing this one.

Where the BPM comes from (a number, tap tempo, an audio analysis, a MIDI clock) is the app's business. The core only converts.

## D2: Re-anchoring the motion on configure

The compositor engine describes motion in closed form: an anchor offset per lane, the time easing starts, the easing duration and full speeds. Changing speeds kept the old anchor, so the new speed applied retroactively.

`configure` now takes the current time and re-anchors: for each lane, the new anchor is chosen so that the motion, evaluated with the new speeds and easing at `now`, gives the lane's current offset. The ease-in phase is kept: a lane still easing in continues easing at the new speed, a lane at full speed changes speed at once. A lane at rest is not affected. The frame engine already integrated offsets step by step; it now shares the same anchors, so switching engines after a speed change does not jump either.

A sudden change of speed is intended: music changes tempo on the beat, and an extra ease would lag behind it. Apps that want a gradual change can step the speed over a few updates.

## D3: `bpmToSpeed(bpm, distancePerBeat)`

`distancePerBeat` in pixels keeps the helper independent of the layout: one lane width per beat, one row of items or any distance. The result is pixels per second (`bpm / 60 × distancePerBeat`). Non-finite or negative input returns `0`, which turns drift off rather than reversing it; direction stays with `drift.lanes`.
