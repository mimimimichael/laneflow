/**
 * laneflow: endless, drifting, virtualized lanes for storefronts and screens.
 *
 * @packageDocumentation
 */

export type { DriftOptions } from './drift/drift.ts'
export { bpmToSpeed } from './drift/drift.ts'
export type { Impression, ImpressionOptions } from './impressions/impressions.ts'
export { resolveLaneCount } from './layout/lanes.ts'
export type { Layout, LayoutResult } from './layout/layout.ts'
export { computeLayout, createLayout } from './layout/layout.ts'
export type {
  Direction,
  ExtraContext,
  ItemRect,
  Key,
  Lanes,
  LayoutOptions,
  LayoutWarning,
  Placement,
} from './layout/types.ts'
export type {
  Announcements,
  CellInfo,
  EndReachedContext,
  FlowAnchor,
  FlowSnapshot,
  LaneFlow,
  LaneFlowOptions,
  ScrollAlign,
  ScrollSource,
  ScrollToItemOptions,
  WheelMode,
} from './runtime/flow.ts'
export { createLaneFlow } from './runtime/flow.ts'
export type { Pausable, PauseButtonOptions } from './runtime/pause.ts'
export { createPauseButton } from './runtime/pause.ts'
