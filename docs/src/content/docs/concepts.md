---

title: Concepts
description: The mental model and vocabulary of laneflow.
---

A **flow** is an endless stream of **items** sorted into **lanes**. Lanes move on their own through **drift**, and together through **scroll** when a person interacts. Only what is in the **viewport** is rendered.

## Vocabulary

laneflow uses the terms of CSS wherever one exists, so it feels familiar to anyone who knows [`display: grid-lanes`](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout/Grid_lanes).

| Term                         | Meaning                                                                          | Origin                 |
| ---------------------------- | -------------------------------------------------------------------------------- | ---------------------- |
| `lanes`                      | Lane count or lane breakpoints                                                   | CSS grid-lanes         |
| `gap`                        | Spacing between lanes and items                                                  | CSS `gap`              |
| `direction`                  | `'vertical'` or `'horizontal'` lanes                                             | laneflow               |
| `aspectRatio`                | Width divided by height of an item                                               | CSS `aspect-ratio`     |
| `extra`                      | Fixed pixels added along the lane that do not scale, e.g. for a caption or price | laneflow               |
| `drift`                      | Autonomous motion of a lane, with its own speed and direction                    | laneflow               |
| `loop`                       | Seamless repetition of the items once the source is exhausted                    | laneflow               |
| `onEndReached` / `exhausted` | Request more items / the source has no more                                      | React Native, TanStack |

## Item size

Every item size is known before rendering: the lane size, scaled by the item's `aspectRatio`, plus its `extra` pixels.

In vertical lanes that are 300px wide, an item with `aspectRatio: 1` and `extra: 72` is 300px wide and 372px tall. In horizontal lanes the same rule applies along the width.

## Drift and scroll

Drift and scroll are separate. Drift moves each lane on its own and may run lanes against each other. Scroll is what a person does: it always moves all lanes together, directly under the finger or pointer. Any interaction pauses drift; drift eases back in after an idle delay.
