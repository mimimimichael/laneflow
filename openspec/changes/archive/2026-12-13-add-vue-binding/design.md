# Design

## Context

Mirrors the React binding (cell store, stable accessors, value comparison for object options, framework-owned server markup with `hydrate: false`). Vue differs in how it renders into foreign elements and how listeners reach a component.

## Decisions

### V1: Render function, no SFC

The component is written with `defineComponent` and `h`, so the package needs no Vue compiler in its build and ships plain ESM with types. Generic item types come from a typed wrapper (`LaneFlow` cast to a generic component signature).

### V2: Teleport into cells

The runtime calls `render(cell, item, info)`; the binding stores the cell in a shallow reactive map and the component renders one `Teleport` per cell, keyed by slot, with the default slot inside. Vue flushes component updates in a microtask, before the browser paints the frame in which the runtime mounted the cell, so new cells never show up empty. The map is replaced, not mutated, once per microtask batch.

### V3: Callbacks as props

`onEndReached`, `onImpression` and `onWarning` are declared function props. Vue binds `@end-reached` to the `onEndReached` prop, so listeners are called directly and the return value of `@end-reached` (a promise) reaches the runtime. Without a warning listener, warnings go to the console in development, as in the runtime.

### V4: Updates without restart

A watcher compares props after each change: plain options by identity, `lanes`, `drift`, `impressions` and `announce` by value. Accessors and callbacks are wrapped once and call the latest prop, so new functions never restart the flow. `initialAnchor` is read when the component mounts.

### V5: Server rendering

As in React (D16): the component renders `renderServerLayout` markup for `serverCount` items (default 24) on the server and in the first client render, so hydration matches. After mount, the runtime starts with `hydrate: false` and the server markup is removed in the same tick, before paint.

### V6: Unmount and KeepAlive

Unmounting destroys the runtime. `KeepAlive` deactivation destroys it too, since the detached element cannot be measured, and activation starts it again at the saved anchor and paused state. The last end request is remembered per component instance, so a reactivation for the same `items` does not repeat a pending request, as remounts in React do not.

### V7: Restoring near the end (runtime fix)

Restoring an anchor close to the end of a flow landed a few items early: the runtime placed items only up to the anchor, so the content height used the estimate for the rest and the browser clamped the scroll position. `restore` now places what the view will show before sizing the content. Found through the KeepAlive test; a runtime test covers it.
