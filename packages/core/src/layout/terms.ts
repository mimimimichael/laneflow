/**
 * Internal: the linear terms of a slot's rect, independent of the lane size
 * `s` within a lane range. Main start = padding + s * a + b, main size =
 * s * scale + extra, cross start = padding + lane * (s + gap). Used to
 * render exact CSS on the server.
 */
export interface SlotTerms {
  lane: number
  a: number
  b: number
  scale: number
  extra: number
}

export const TERMS: unique symbol = Symbol('laneflow.terms')

export interface WithTerms {
  [TERMS](slot: number): SlotTerms | undefined
}
