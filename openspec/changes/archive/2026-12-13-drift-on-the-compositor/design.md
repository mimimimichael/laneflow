# Design

## Context

Follows `harden-accessibility`. The spike patch (`compositor-drift-spike.patch`) proved the approach for looping flows; this change makes it the default for every drifting flow.

## Decisions

### C1: Analytic motion

Drift already follows a closed-form motion from the last rest: constant until `restUntil`, a smoothstep ease-in over `easing` ms, then full speed. `offsetAt(motion, lane, t)` evaluates it; `drift.motion()` exposes the anchor offsets, `restUntil`, easing and lane speeds; `drift.sync(t)` sets the offsets from the clock. The frame engine integrates per frame (and caps steps at 100 ms); the compositor engine samples the same curve, so both agree within a pixel.

### C2: Per-cell animations along a shared horizon

Each mounted cell gets `el.animate(keyframes, { duration: 20 s, fill: 'forwards' })` whose `startTime` is the horizon start on the document timeline. Keyframes: the horizon start, 17 samples across the ease-in, the time a non-looping lane reaches the end of its content, and the horizon end; positions are the cell's layout position plus `offsetAt`, clamped to the content in non-looping flows. All cells of a lane share keyframe times, so lanes move as one. The horizon renews after 10 s. Animations are cancelled while drift rests and created 600 ms before it leaves rest, so input that keeps drift resting (scrolling) creates none.

Alternatives: per-lane wrapper elements animated once (fewer animations, but changes the DOM structure that reading order, hit testing and `contain` rely on); CSS scroll-driven animations (no timeline for autonomous motion); `composite: 'add'` over static transforms (not reliably composited).

### C3: A pump instead of frames

A timer (500 ms, 250 ms with impressions, rounded to a frame) brings offsets to the clock, renders (mount, release, impressions, end requests, balanced rebase) and plans the next run: at the next pump interval while moving, 600 ms before rest ends, or when the next hold expires. Mounting covers what the fastest lane reaches within 1.5 pump intervals beyond overscan.

### C4: When the frame engine runs

The compositor engine needs `Element.animate` and drift no faster than one viewport per pump interval; otherwise the frame engine runs. Switching (option change, reduced motion, resize) catches offsets up first, so nothing jumps.

### C5: Hidden tabs

Animations keep their clock while a tab is hidden; the frame engine does not run then. To match, the compositor engine records the offsets when the tab hides and, when it shows again, restarts the motion from there with an ease-in.

### C7: No layout reads while animations run

With running animations, every layout read from script (scroll position, element size) first brings the animated styles up to date. The runtime therefore keeps its own scroller's size and scroll position from the last read until a resize or scroll event, or its own write, says otherwise, and the compositor engine checks its speed limit against the size the last render read. This took appending 1,000 items from about 5 ms back to about 3 ms at the reference conditions.

### C8: Per-cell animation times

Each cell's animation starts when it is created and is renewed halfway through its 20 seconds, staggered by slot over eight seconds, so renewals never touch every cell in one task. Start times are set directly on the document timeline, which counts from the same origin as `performance.now()`; animations fill backward too, so a cell never shows its static position for a frame before its animation starts. Input reads the offsets at the timeline's current time, the frame on screen, so lanes stop exactly where they are seen.

### C6: The core size ceiling rises to 15 kB

The second engine adds about 1.2 kB, bringing the core and runtime to about 13.6 kB minified and gzipped. Both engines stay: the frame engine is the fallback. The ceiling is a guard against outliers, not a target, so it moves to 15 kB, leaving room for the planned bindings' shared code without another bump.

## Risks / Trade-offs

- Up to a few dozen running animations; measured cheaper than the frame loop on every tested configuration.
- Mounting lags motion by up to one pump; covered by the extra reach.
- Impressions are sampled at pump time (250 ms) rather than per frame; their thresholds are in hundreds of milliseconds already.
