/**
 * The single source for every option table in the docs. Typed as records
 * over the runtime's option types, so adding or removing an option fails
 * type checking until this catalog matches.
 */
import type {
  Announcements,
  CellInfo,
  DriftOptions,
  Impression,
  ImpressionOptions,
  LaneFlow,
  LaneFlowOptions,
  LayoutWarning,
} from '@laneflow/core'

export type Framework = 'js' | 'react' | 'vue' | 'svelte' | 'element'

export type Group =
  | 'Data'
  | 'Rendering'
  | 'Layout'
  | 'Scrolling'
  | 'Loading'
  | 'Motion'
  | 'Accessibility'
  | 'Tracking'
  | 'Position'
  | 'Diagnostics'

export interface OptionDoc {
  /** TypeScript type, as shown to readers. */
  type: string
  /** Default value, as code; omitted for required options. */
  default?: string
  required?: boolean
  group: Group
  /** One or two sentences, Markdown. */
  description: string
  /** Read only when the flow starts; later changes are ignored. */
  startOnly?: boolean
  /** Compared by value, so setting an equal object causes no update. */
  value?: true
  /** Attribute of the custom element, for options that are strings, numbers or booleans. */
  attribute?: string
  /** Frameworks that replace the option with their own mechanism. */
  replacedIn?: Partial<Record<Framework, string>>
}

export const options: Record<keyof LaneFlowOptions<unknown>, OptionDoc> = {
  items: {
    type: 'readonly T[]',
    required: true,
    group: 'Data',
    description:
      'The loaded items. Pass a new array to change them: an array that starts with the old items appends and keeps the scroll position; any other array replaces them and keeps the first visible item in place if it is still there.',
  },
  getKey: {
    type: '(item: T, index: number) => string | number',
    required: true,
    group: 'Data',
    description:
      'A stable, unique key per item. Items are measured once per key and cached, and server markup is matched by key.',
  },
  getAspectRatio: {
    type: '(item: T, index: number) => number',
    required: true,
    group: 'Data',
    description:
      'Width divided by height of the item, usually of its image. Invalid values are treated as `1` and warned about in development.',
  },
  getExtra: {
    type: '(item: T, index: number, context: { rem: number }) => number',
    default: '() => 0',
    group: 'Data',
    description:
      'Pixels along the lane that do not scale with the lane size, such as a caption or a price. `context.rem` is the root font size, so text space can grow with the user’s text size.',
  },
  getLabel: {
    type: '(item: T, index: number) => string | undefined',
    group: 'Accessibility',
    description: 'Accessible name of each item’s article, usually its title.',
  },
  render: {
    type: '(cell: HTMLElement, item: T, info: CellInfo) => void',
    required: true,
    group: 'Rendering',
    description:
      'Fills a cell. Called when the cell mounts and again when its item object or its size changes; `info.hydrating` is true for a server-rendered cell on its first call.',
    replacedIn: {
      react: 'the `children` function',
      vue: 'the default slot',
      svelte: 'the `item` snippet',
    },
  },
  release: {
    type: '(cell: HTMLElement, item: T) => void',
    group: 'Rendering',
    description: 'Called before a cell is removed, to clean up what `render` set up.',
    replacedIn: {
      react: 'React unmounting the cell’s content',
      vue: 'Vue unmounting the slot content',
      svelte: 'Svelte unmounting the cell’s snippet',
    },
  },
  hydrate: {
    type: 'boolean',
    default: 'true',
    group: 'Rendering',
    startOnly: true,
    description:
      'Takes over server-rendered items inside the root. Bindings whose framework renders the server markup itself set it to `false`.',
    replacedIn: {
      react: 'the component’s own server rendering',
      vue: 'the component’s own server rendering',
      svelte: 'the component’s own server rendering',
    },
  },
  lanes: {
    type: 'number | Record<number, number>',
    default: '1',
    group: 'Layout',
    value: true,
    attribute: 'lanes',
    description:
      'A lane count, or breakpoints from a minimum container size in pixels to a lane count, such as `{ 0: 2, 640: 3, 960: 4 }`. The container size is its width for vertical lanes and its height for horizontal lanes.',
  },
  gap: {
    type: 'number',
    default: '16',
    group: 'Layout',
    attribute: 'gap',
    description: 'Pixels between lanes and between items in a lane.',
  },
  padding: {
    type: 'number',
    default: '0',
    group: 'Layout',
    attribute: 'padding',
    description: 'Pixels around the content.',
  },
  direction: {
    type: "'vertical' | 'horizontal'",
    default: "'vertical'",
    group: 'Layout',
    attribute: 'direction',
    description: 'Whether lanes run down (columns) or sideways (rows).',
  },
  placement: {
    type: "'balanced' | 'round-robin'",
    default: "'balanced', or 'round-robin' when lanes drift at different speeds",
    group: 'Layout',
    attribute: 'placement',
    description:
      '`balanced` puts each item into the lane that ends first; `round-robin` fills lanes in turn, so lanes can drift apart without bound.',
  },
  rem: {
    type: 'number',
    group: 'Layout',
    description:
      'Root font size passed to `getExtra`. Measured and kept current by default; set it only to override the measurement.',
  },
  loop: {
    type: 'boolean',
    default: 'false',
    group: 'Layout',
    attribute: 'loop',
    description:
      'Repeats the items seamlessly once `exhausted` is true. Until then the end of the items is a real end.',
  },
  overscan: {
    type: 'number',
    default: '400',
    group: 'Scrolling',
    attribute: 'overscan',
    description: 'Pixels rendered beyond each edge of the viewport.',
  },
  scroller: {
    type: "'self' | 'window'",
    default: "'self'",
    group: 'Scrolling',
    attribute: 'scroller',
    description:
      '`self`: the flow fills its nearest positioned ancestor and scrolls inside it. `window`: the flow grows with its content and the page scrolls (vertical lanes only).',
  },
  wheel: {
    type: "'auto' | 'native' | 'horizontal'",
    default: "'auto'",
    group: 'Scrolling',
    attribute: 'wheel',
    description:
      'What a vertical mouse wheel does over horizontal lanes. `auto` scrolls the flow sideways only if nothing around it scrolls vertically.',
  },
  exhausted: {
    type: 'boolean',
    default: 'false',
    group: 'Loading',
    attribute: 'exhausted',
    description: 'No more items exist. Stops `onEndReached` and lets looping start.',
  },
  endThreshold: {
    type: 'number',
    default: '1',
    group: 'Loading',
    attribute: 'end-threshold',
    description: 'Distance from the end, in viewports, at which `onEndReached` fires.',
  },
  onEndReached: {
    type: '(context: { signal: AbortSignal }) => unknown',
    group: 'Loading',
    description:
      'Asks for more items, once per reached end until the last item changes. Return a promise: while it is pending the feed is busy, and a rejection allows the next request. `signal` aborts when the items are replaced, the source is exhausted or the flow is destroyed.',
  },
  drift: {
    type: 'boolean | DriftOptions',
    default: 'false',
    group: 'Motion',
    value: true,
    attribute: 'drift',
    description:
      'Lets lanes move on their own. `true` uses the defaults; see the drift options below.',
  },
  label: {
    type: 'string',
    group: 'Accessibility',
    attribute: 'label',
    description: 'Accessible name of the feed, such as "Products".',
  },
  announce: {
    type: 'boolean | Announcements',
    default: 'false',
    group: 'Accessibility',
    value: true,
    attribute: 'announce',
    description:
      'Announces loading, loaded items, the end of the list and failed requests in a polite live region. `true` uses English texts; an object replaces them.',
  },
  onImpression: {
    type: '(impression: Impression<T>) => void',
    group: 'Tracking',
    description:
      'Called once per visible period when an item has been seen long enough. The impression has `item`, `key`, `index`, `repeat` and `duration`.',
  },
  impressions: {
    type: '{ minTime?: number; minShare?: number }',
    default: '{ minTime: 1000, minShare: 0.5 }',
    group: 'Tracking',
    value: true,
    description: 'When an item counts as seen; see the impression options below.',
  },
  initialAnchor: {
    type: '{ key: string | number; offset: number }',
    group: 'Position',
    value: true,
    startOnly: true,
    description:
      'Reading position to show when the flow starts, from `getAnchor()`. Ignored if the key is not among the loaded items.',
  },
  onWarning: {
    type: '(warning: { code: string; message: string; key?; index? }) => void',
    default: 'console.warn in development',
    group: 'Diagnostics',
    description:
      'Receives warnings about invalid input and setup problems, such as a missing pause control.',
  },
}

export interface SubOptionDoc {
  type: string
  default?: string
  description: string
  /** Plain JavaScript only: bindings do not expose it. */
  jsOnly?: true
}

export const driftOptions: Record<keyof DriftOptions, SubOptionDoc> = {
  speed: {
    type: 'number',
    default: '30',
    description:
      'Base speed in pixels per second. Positive moves content toward the start, like scrolling forward. Changing it while drifting continues from where the lanes are. `bpmToSpeed(bpm, distancePerBeat)` derives it from a tempo.',
  },
  lanes: {
    type: 'readonly number[]',
    default: '[1]',
    description:
      'Speed factor per lane, repeated across lanes: `[1, -1]` runs every second lane backward, `[1, 0.5]` gives a parallax look, `0` keeps a lane still.',
  },
  idle: {
    type: 'number',
    default: '5000',
    description: 'Milliseconds without user input before drift resumes.',
  },
  maxHold: {
    type: 'number',
    default: '30000',
    description:
      'Milliseconds a hover, focus or pressed pointer keeps drift at rest without any activity. `0` turns holds off; `Infinity` holds as long as the hover or focus lasts.',
  },
  ignoreInput: {
    type: 'boolean',
    default: 'false',
    description:
      '`true` makes drift ignore user input: hovering, focusing, pressing, touching, wheeling, key presses and scrolling neither pause nor hold it. Items stay clickable, scrolling works, and `pause()` / `resume()` still apply.',
  },
  easing: {
    type: 'number',
    default: '1200',
    description: 'Milliseconds drift takes to ease from rest to full speed.',
  },
  pauseControl: {
    type: "'auto' | 'custom' | 'none'",
    default: "'auto'",
    description:
      '`auto` expects `createPauseButton` and warns in development without one. `custom`: your own control. `none`: an unattended screen nobody interacts with.',
  },
  engine: {
    type: "'compositor' | 'frame'",
    default: "'compositor'",
    description:
      '`compositor` runs the motion as Web Animations off the main thread; `frame` moves cells from a frame loop, and is the fallback where Web Animations are missing or drift is very fast.',
  },
  reducedMotion: {
    type: "'respect' | 'ignore'",
    default: "'respect'",
    description: '`respect` keeps drift off when the system asks for reduced motion.',
  },
}

export const impressionOptions: Record<keyof ImpressionOptions, SubOptionDoc> = {
  minTime: {
    type: 'number',
    default: '1000',
    description: 'Milliseconds an item must stay visible.',
  },
  minShare: {
    type: 'number',
    default: '0.5',
    description: 'Share of the item, from 0 to 1, that must be visible.',
  },
}

export const announcements: Record<keyof Announcements, SubOptionDoc> = {
  loading: {
    type: 'string',
    default: '"Loading more items"',
    description: 'While a request runs.',
  },
  loaded: {
    type: '(count: number) => string',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the default shown as code
    default: '`${count} items loaded`',
    description: 'When new items arrived.',
  },
  end: { type: 'string', default: '"End of list"', description: 'When the source is exhausted.' },
  failed: {
    type: 'string',
    default: '"Could not load more items"',
    description: 'When a request was rejected.',
  },
}

/** The order in which groups appear in a reference. */
export const groups: Group[] = [
  'Data',
  'Rendering',
  'Layout',
  'Scrolling',
  'Loading',
  'Motion',
  'Accessibility',
  'Tracking',
  'Position',
  'Diagnostics',
]

const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** How an option is written in a framework. */
export function spell(name: string, framework: Framework): string {
  if (framework === 'vue') {
    if (/^on[A-Z]/.test(name)) return `@${kebab(name.slice(2)).slice(1)}`
    return kebab(name)
  }
  return name
}

export const cellInfo: Record<keyof CellInfo, SubOptionDoc> = {
  key: { type: 'string | number', description: 'The item’s key.' },
  index: { type: 'number', description: 'Index of the item in `items`.' },
  slot: {
    type: 'number',
    description:
      'Position in the endless sequence; unique per mounted cell, also while looping. Use it as the render key.',
  },
  cycle: {
    type: 'number',
    description:
      'How often the sequence repeated before this slot: `0` for the original items, `1` for the first repetition, `-1` before the start.',
  },
  lane: { type: 'number', description: 'Lane of the cell, from `0`.' },
  width: { type: 'number', description: 'Width of the cell in pixels, for picking an image size.' },
  height: { type: 'number', description: 'Height of the cell in pixels.' },
  hydrating: {
    type: 'boolean',
    description:
      'True on the first call for a server-rendered cell: its markup is there already, so attach behavior instead of replacing it.',
  },
}

export const impressionFields: Record<keyof Impression<unknown>, SubOptionDoc> = {
  item: { type: 'T', description: 'The item that was seen.' },
  key: { type: 'string | number', description: 'Its key.' },
  index: { type: 'number', description: 'Its index in `items`.' },
  slot: { type: 'number', description: 'Its position in the endless sequence.' },
  repeat: {
    type: 'boolean',
    description: 'True when the impression came from a loop repetition.',
  },
  duration: {
    type: 'number',
    description: 'Milliseconds the item had been visible when the impression was reported.',
  },
}

/** Members of the runtime handle; bindings expose the same, except where noted. */
export const handle: Record<keyof LaneFlow<unknown>, SubOptionDoc> = {
  update: {
    type: '(options: Partial<LaneFlowOptions<T>>) => void',
    description:
      'Changes some options; the rest keep their values. Only in plain JavaScript: bindings pass changed props or properties for you.',
    jsOnly: true,
  },
  layout: {
    type: 'Layout<T>',
    description: 'The layout engine, for reading positions. Only in plain JavaScript.',
    jsOnly: true,
  },
  pause: {
    type: '() => void',
    description: 'Pauses drift until `resume` is called, whatever the user does.',
  },
  resume: { type: '() => void', description: 'Resumes drift paused with `pause`, easing in.' },
  paused: { type: 'boolean', description: 'True while drift is paused with `pause`.' },
  scrollTo: {
    type: '(target: { key } | { index }, options?: { align?, behavior? }) => boolean',
    description:
      'Brings an item into view. `align` is `start` (default), `center`, `end` or `nearest`; `behavior` is `instant` (default) or `smooth`. Returns `false`, and leaves the position unchanged, if no loaded item matches.',
  },
  getAnchor: {
    type: '() => { key, offset } | undefined',
    description:
      'The reading position: the key of the first visible item and its offset from the start of the viewport. Pass it back as `initialAnchor`.',
  },
  inspect: {
    type: '() => FlowSnapshot',
    description: 'What the flow is showing right now: lanes, viewport and mounted cells, as data.',
  },
  destroy: {
    type: '() => void',
    description:
      'Removes all cells and listeners and restores the element’s style. Only in plain JavaScript: bindings do it when they unmount.',
    jsOnly: true,
  },
}

/** Members of `<lane-flow>` beyond its option properties, taken from the handle where they match. */
type ElementMember =
  | Exclude<keyof LaneFlow<unknown>, 'update' | 'layout' | 'destroy' | 'scrollTo'>
  | 'scrollToItem'
  | 'running'

export const elementMembers: Record<ElementMember, SubOptionDoc> = {
  pause: {
    ...handle.pause,
    description: `${handle.pause.description} Also works before the flow starts.`,
  },
  resume: handle.resume,
  paused: handle.paused,
  scrollToItem: {
    ...handle.scrollTo,
    description: `${handle.scrollTo.description} Named \`scrollToItem\` because elements already have a native \`scrollTo\`. Returns \`false\` before the flow starts.`,
  },
  getAnchor: {
    ...handle.getAnchor,
    description: `${handle.getAnchor.description} Kept while the element is disconnected.`,
  },
  inspect: {
    ...handle.inspect,
    description: `${handle.inspect.description} Throws before the flow starts.`,
  },
  running: {
    type: 'boolean',
    description:
      'True while the flow runs: connected, with `items`, `getKey`, `getAspectRatio` and `render` set.',
  },
}

export const warnings: Record<LayoutWarning['code'], string> = {
  'invalid-aspect-ratio': 'An aspect ratio is not a finite number above 0; `1` is used.',
  'invalid-extra': 'An extra is not a finite number of 0 or more; `0` is used.',
  'invalid-lane-count': 'A lane count is below 1, not a number or above 256; it is clamped.',
  'invalid-item':
    'The items contain `null` or `undefined`; those entries are skipped and indices keep referring to the items array.',
  'lanes-too-narrow':
    'The container leaves lanes under 1px across for the lane count, gap and padding; use fewer lanes, breakpoints, or a smaller gap or padding.',
  'duplicate-key':
    'Two items close to each other have the same key; keys must be unique, because items are measured and found by key.',
  'unsupported-scroller': "`scroller: 'window'` with horizontal lanes; `'self'` is used.",
  'hydration-mismatch':
    'A server-rendered cell holds another item than the client has at that position; it is rendered again.',
  'loop-not-exhausted':
    '`loop` is on, but nothing can ever set `exhausted`, so the flow will never loop.',
  'no-pause-control':
    'Drift moved for five seconds without a pause button for the flow (WCAG 2.2.2).',
  'pause-control-after-feed': 'The pause button comes after the feed in document order.',
}
