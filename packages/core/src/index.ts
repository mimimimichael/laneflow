/**
 * laneflow: endless, drifting, virtualized lanes for storefronts and screens.
 *
 * @packageDocumentation
 */

export type { DriftOptions } from './drift/drift.ts'
export { resolveLaneCount } from './layout/lanes.ts'
export type { Layout, LayoutResult } from './layout/layout.ts'
export { computeLayout, createLayout } from './layout/layout.ts'
export type {
  Direction,
  ItemRect,
  Key,
  Lanes,
  LayoutOptions,
  LayoutWarning,
  Placement,
} from './layout/types.ts'
export type {
  CellInfo,
  LaneFlow,
  LaneFlowOptions,
  ScrollSource,
  WheelMode,
} from './runtime/flow.ts'
export { createLaneFlow } from './runtime/flow.ts'
export type { PauseButtonOptions } from './runtime/pause.ts'
export { createPauseButton } from './runtime/pause.ts'
