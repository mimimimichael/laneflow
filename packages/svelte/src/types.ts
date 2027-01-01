import type {
  CellInfo,
  FlowAnchor,
  FlowSnapshot,
  Key,
  LaneFlowOptions,
  ScrollToItemOptions,
} from '@laneflow/core'
import type { Snippet } from 'svelte'
import type { HTMLAttributes } from 'svelte/elements'

/** Props of `LaneFlow`: the runtime options, with an item snippet instead of `render`. */
export interface LaneFlowProps<T>
  extends Omit<LaneFlowOptions<T>, 'render' | 'release' | 'hydrate'>,
    Omit<HTMLAttributes<HTMLDivElement>, 'item'> {
  /** Renders an item into its cell. */
  item: Snippet<[T, CellInfo]>
  /** Number of items rendered on the server and in the first client render. Default 24; 0 turns it off. */
  serverCount?: number | undefined
  /** Identifies the flow in the page, to scope its server CSS. Default: generated per component. */
  id?: string | undefined
}

/** Methods and state exposed through `bind:this`. */
export interface LaneFlowHandle {
  pause(): void
  resume(): void
  readonly paused: boolean
  scrollTo(target: { key: Key } | { index: number }, options?: ScrollToItemOptions): boolean
  /** The reading position, for the `initialAnchor` prop of a later mount. */
  getAnchor(): FlowAnchor | undefined
  inspect(): FlowSnapshot
}
