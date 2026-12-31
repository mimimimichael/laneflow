---
title: Accessibility
description: What laneflow guarantees for keyboard, screen reader and motion-sensitive users, and what your app has to do.
---

laneflow is built for public websites, not only for unattended screens. These guarantees hold in every flow; each is covered by browser tests in Chromium, Firefox and WebKit, and the content of every page of these docs, demos included, is checked against the WCAG 2.2 A and AA rules of axe in all three.

## What laneflow does

**Feed semantics.** The flow is a `feed` with one `article` per rendered item. Each article carries its position (`aria-posinset`) and the total (`aria-setsize`, `-1` while more items may load). Give the feed a name with the `label` option, such as `label: 'Products'`, and each article a name with `getLabel` (see below).

**Busy while loading.** While a request from `onEndReached` is pending, and while the feed is still empty but may receive items, it is marked `aria-busy`, so screen readers wait for the new items instead of announcing a half-loaded or empty list.

**Reading order is item order.** Items are in the document in item order, whatever lane they appear in, so screen readers read them in the order of your data, not column by column.

**Reading ahead.** Screen readers in browse mode read the page without moving focus. Besides the items near the viewport, the five items after the last visible one are always rendered, so reading does not stop at the edge of the screen.

**Repetitions are hidden, but clickable.** In a looping flow, each item is exposed to assistive technology and the tab order only once. Repetitions are `aria-hidden`, and the runtime sets `tabindex="-1"` on them and on the links and buttons inside (restoring your values when a copy becomes the exposed one). They still take clicks and taps. When a click moves focus into a repetition, that copy becomes the exposed one, so focus is never inside hidden content.

**Focus is never lost.** A focused item stays rendered, even when it leaves the viewport. When the items change and the focused item is gone (a filter removed it), focus moves to the item now at its position, or to the last item, or to the feed itself when it is empty.

**Motion.** Drift stops while the user touches, hovers, scrolls or has focus inside the flow; a hover or focus without any activity ends after `maxHold` (see [Drift](../drift/)). When the system asks for reduced motion, drift is off unless you opt in.

## Keyboard

| Key | Where | What happens |
| --- | --- | --- |
| Tab, Shift+Tab | the last or first tab stop of an item | Next or previous item, also items that are not rendered yet. Links and buttons inside an item come first. |
| Page Down, Page Up | an item, but not a text field | Next or previous item. Inside inputs, text areas, selects and editable content, the keys keep their usual meaning. |
| Ctrl+End | anywhere in the feed | Focus moves to the first tab stop after the feed. |
| Ctrl+Home | anywhere in the feed | Focus moves to the last tab stop before the feed. |

At the last item, Tab leaves the flow. In a looping flow, Tab goes once through all items, starting at the item where focus entered, and then leaves, so focus is never trapped. Entering with Shift+Tab from below goes through the items backward.

A focused item is scrolled into view. If your page has a sticky header or footer, declare its size with `scroll-padding` on the scroller (the flow's element, or `html` for `scroller: 'window'`), and focused items stay clear of it:

```css
html {
  scroll-padding-top: 64px; /* height of the sticky header */
}
```

## What your app does

**Offer a pause control** wherever drift runs while people read. Motion that lasts longer than five seconds must be pausable (WCAG 2.2.2); stopping on hover or focus does not count, because it resumes by itself. laneflow has a ready-made button:

```js
import { createPauseButton } from '@laneflow/core'

const button = createPauseButton(flow, { pauseLabel: 'Pause motion', resumeLabel: 'Resume motion' })
flowElement.before(button)
```

Put it **before** the flow, so keyboard and screen reader users reach it before the moving content. Its label says what it will do next, it is at least 24 by 24 pixels, and you can style it like your other buttons.

In development, laneflow warns when drift has moved for five seconds and no ready-made button exists for the flow (`no-pause-control`), and when the button comes after the flow (`pause-control-after-feed`). If you build your own control with `flow.pause()`, `flow.resume()` and `flow.paused`, set `drift: { pauseControl: 'custom' }`. On an unattended screen that nobody interacts with, set `pauseControl: 'none'`.

**Name the items.** Give each article a name, usually the product or post title:

```js
createLaneFlow(root, {
  // ...
  getLabel: (product) => product.title,
})
```

The same option on `renderServerLayout` names the server-rendered articles. If your item shows its title as visible text, you can instead set `aria-labelledby` in `render` to that element's id.

**Announce loading, if it helps your users.** `announce: true` adds a polite live region that says "Loading more items", "20 items loaded", "End of list" and "Could not load more items". It is off by default, because frequent announcements are noise for many people. Replace the texts, for example to translate them:

```js
createLaneFlow(root, {
  // ...
  announce: {
    loading: 'Weitere Produkte werden geladen',
    loaded: (count) => `${count} Produkte geladen`,
    end: 'Keine weiteren Produkte',
    failed: 'Produkte konnten nicht geladen werden',
  },
})
```

**Size text space in rem.** Cells have a fixed size, and laneflow clips what does not fit. Text that people enlarge, with the browser's text-only zoom or their own styles, needs more room. `getExtra` receives the root font size, and laneflow lays out again when it changes:

```js
getExtra: (product, index, { rem }) => 3 * 1.5 * rem, // three lines of text
```

Budget a line height of 1.5em per line, as in the example: that also fits the text spacing that WCAG 1.4.12 asks pages to tolerate. Full page zoom needs nothing from you: at 400 % the flow simply gets narrower, and a vertical flow never scrolls sideways.

**Make item content accessible.** laneflow cannot know what is in an item: give images alternative text, links meaningful names, and keep one heading level for item titles.

**Name the feed** with `label` when the page has more than one flow, or when the surrounding heading does not describe it.

## Checked by hand before 1.0

Automated tests cannot run a screen reader. Before the 1.0 release, the demos are checked by hand with NVDA and Firefox, JAWS and Chrome, VoiceOver and Safari on macOS and iOS, and TalkBack and Chrome on Android: reading the feed in browse mode, tabbing through it, pausing drift, and hearing announcements. The checklist is in `CONTRIBUTING.md`.
