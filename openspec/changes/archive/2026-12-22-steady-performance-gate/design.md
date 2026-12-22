# Design

## Context

Budgets are gates on shared CI machines, with the CPU throttled four to seven times. Medians already absorb noise for times. "No dropped frame" had no such protection.

## Decisions

### D-S1: A drop has to reproduce

One clean round passes. Otherwise the scenario runs again until three rounds agree, five at most, and the median round has to be free of drops. What laneflow does wrong comes back: with 25 ms added to every append, both append scenarios failed; a single 60 ms hiccup passed. With a 30 ms block every 907 ms, two of three scenarios failed; the third missed no frame in its only round, which the previous gate could miss as well.

Rejected: allowing one drop per run, which hides a small regression for good; repeating the whole job, which hides the numbers of the first run; Playwright retries, which pass on one lucky round out of three.

The price: a defect that drops a frame only rarely, in fewer than half of the rounds, no longer fails the build. The drops of every round are in the results.

### D-S2: Who caused a missed frame is read from a trace

The gate adds up the CPU time of the main thread between two frames, counted from the time each frame was due. Below half a display frame, the main thread had time to spare. CPU throttling counts as CPU time, checked with a fixed 100 ms loop at 1x, 4x and 7x. Pauses have to stay under 1 % of frames, so an overloaded compositor still fails the build.

Counting from the time a callback ran is wrong: work that delays a frame ends before its callback starts, and looked like a pause.

### D-S3: Growth compares medians

DOM counters include removed cells until the next collection, so one sample varies by a third. The median of the last three samples is compared with that of the first three, within the same limit.

### D-S4: Unclear times are measured longer

On the fastest CI machines, throttled almost seven times, appending takes 6 to 7 ms of the allowed 8 ms, from a median of only five appends. A result over the limit is therefore measured for three rounds, and the median of all fifteen appends counts, as for the per-frame growth.
