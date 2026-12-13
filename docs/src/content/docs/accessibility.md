---
title: Accessibility
description: What laneflow guarantees for keyboard, screen reader and motion-sensitive users, and what your app has to do.
---

laneflow is built for public websites, not only for unattended screens. These guarantees hold in every flow; each is covered by browser tests in Chromium, Firefox and WebKit, and the content of every page of these docs, demos included, is checked against the WCAG 2.2 A and AA rules of axe in all three.

## What laneflow does

**Feed semantics.** The flow is a `feed` with one `article` per rendered item. Each article carries its position (`aria-posinset`) and the total (`aria-setsize`, `-1` while more items may load). Give the feed a name with the `label` option, such as `label: 'Products'`.

**Busy while loading.** While a request from `onEndReached` is pending, and while the feed is still empty but may receive items, it is marked `aria-busy`, so screen readers wait for the new items instead of announcing a half-loaded or empty list.

**Reading order is item order.** Items are in the document in item order, whatever lane they appear in, so screen readers read them in the order of your data, not column by column.

**Keyboard.** Every item is focusable. Tab moves through items in item order, including the links and buttons inside each item, and moves on to items that are not rendered yet. Page Down and Page Up jump to the next and previous item. A focused item is scrolled into view and stays rendered, even when it leaves the viewport. At the last item, Tab leaves the flow; in a looping flow, Tab goes through the items once and then leaves, so focus is never trapped.

**Repetitions are hidden, but clickable.** In a looping flow, each item is exposed to assistive technology and the tab order only once. Repetitions are `aria-hidden`, and the runtime sets `tabindex="-1"` on them and on the links and buttons inside (restoring your values when a copy becomes the exposed one). They still take clicks and taps. When a click moves focus into a repetition, that copy becomes the exposed one, so focus is never inside hidden content.

**Motion.** Drift stops while the user touches, hovers, scrolls or has focus inside the flow; a hover or focus without any activity ends after `maxHold` (see [Drift](../drift/)). When the system asks for reduced motion, drift is off unless you opt in.

## What your app does

**Offer a pause control** wherever drift runs while people read. Motion that lasts longer than five seconds must be pausable (WCAG 2.2.2). laneflow has a ready-made button:

```js
import { createPauseButton } from 'laneflow'

const button = createPauseButton(flow, { pauseLabel: 'Pause motion', resumeLabel: 'Resume motion' })
toolbar.append(button)
```

It is a normal `<button>` with `aria-pressed`, so style it like your other buttons. For a custom control, use `flow.pause()`, `flow.resume()` and `flow.paused`; after changing the state from elsewhere, call `button.sync()`.

**Make item content accessible.** laneflow cannot know what is in an item: give images alternative text, links meaningful names, and keep one heading level for item titles.

**Name the feed** with `label` when the page has more than one flow, or when the surrounding heading does not describe it.
