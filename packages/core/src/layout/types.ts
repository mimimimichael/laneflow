/** Identifies an item across renders. */
export type Key = string | number

/** Direction in which lanes run. */
export type Direction = 'vertical' | 'horizontal'

/**
 * How slots are assigned to lanes:
 * - `balanced`: each slot goes to the lane that ends first (masonry)
 * - `round-robin`: slot `s` goes to lane `s mod lanes`, so lanes are
 *   independent strips that can drift apart without bound
 */
export type Placement = 'balanced' | 'round-robin'

/**
 * Lane configuration: a fixed lane count, or breakpoints that map a minimum
 * cross-axis container size (width for vertical lanes, height for horizontal
 * lanes) in pixels to a lane count.
 *
 * @example { 0: 1, 480: 2, 720: 3, 1200: 5 }
 */
export type Lanes = number | Readonly<Record<number, number>>

/** What `getExtra` receives besides the item. */
export interface ExtraContext {
  /** Root font size in pixels, so extras can be written in rem. */
  rem: number
}

/** A warning about invalid input, emitted in development builds. */
export interface LayoutWarning {
  code:
    | 'invalid-aspect-ratio'
    | 'invalid-extra'
    | 'invalid-lane-count'
    | 'invalid-item'
    | 'lanes-too-narrow'
    | 'duplicate-key'
    | 'unsupported-scroller'
    | 'hydration-mismatch'
    | 'loop-not-exhausted'
    | 'no-pause-control'
    | 'pause-control-after-feed'
  message: string
  key?: Key
  index?: number
}

export interface LayoutOptions<T> {
  /** Returns a stable, unique key for an item. */
  getKey: (item: T, index: number) => Key
  /** Returns the item's aspect ratio (width divided by height). */
  getAspectRatio: (item: T, index: number) => number
  /**
   * Returns fixed pixels added along the lane that do not scale with the
   * lane size, e.g. for a caption or price. Defaults to 0.
   */
  getExtra?: ((item: T, index: number, context: ExtraContext) => number) | undefined
  /**
   * Root font size in pixels, passed to `getExtra`. Defaults to 16; the
   * runtime measures it and updates it when the user changes text size.
   */
  rem?: number | undefined
  /** Lane count or breakpoints. Defaults to 1 lane. */
  lanes?: Lanes | undefined
  /** Spacing between lanes and between items in a lane, in pixels. Defaults to 16. */
  gap?: number | undefined
  /** Spacing around the content, in pixels. Defaults to 0. */
  padding?: number | undefined
  /** Lane direction. Defaults to `'vertical'`. */
  direction?: Direction | undefined
  /**
   * Repeat the items seamlessly once the source is exhausted (see
   * `Layout.setExhausted`). Defaults to `false`.
   */
  loop?: boolean | undefined
  /** Default `'balanced'`. Read when the layout is created. */
  placement?: Placement | undefined
  /** Receives warnings about invalid input. Defaults to `console.warn` in development. */
  onWarning?: ((warning: LayoutWarning) => void) | undefined
}

/** Position and size of one item, in pixels, relative to the layout origin. */
export interface ItemRect {
  /**
   * Position in the endless sequence. Equals `index` without looping; with
   * looping, `slot` keeps counting past the last item and below 0.
   */
  slot: number
  /** Index of the item in the items array. */
  index: number
  key: Key
  /** How many times the sequence repeated before this slot; 0 for the original items. */
  cycle: number
  lane: number
  x: number
  y: number
  width: number
  height: number
}
