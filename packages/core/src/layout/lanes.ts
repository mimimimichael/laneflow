import type { Lanes } from './types.ts'

/** Fallback cross size used as placement reference for a fixed lane count. */
export const DEFAULT_REFERENCE_CROSS_SIZE = 1024

interface LaneRange {
  count: number
  /** Inclusive lower bound of the cross size. */
  min: number
  /** Exclusive upper bound, or Infinity. */
  max: number
}

/** Largest supported lane count; larger values are clamped. */
export const MAX_LANES = 256

function sanitizeCount(count: number): number {
  return Number.isFinite(count) && count >= 1 ? Math.min(Math.floor(count), MAX_LANES) : 1
}

/** True if a lane count value is a number from 1 to `MAX_LANES`. */
export function isValidLaneCount(count: unknown): boolean {
  return typeof count === 'number' && Number.isFinite(count) && count >= 1 && count <= MAX_LANES
}

/** Sorted lane ranges for a lane configuration. */
export function laneRanges(lanes: Lanes): LaneRange[] {
  if (typeof lanes === 'number') {
    return [{ count: sanitizeCount(lanes), min: 0, max: Number.POSITIVE_INFINITY }]
  }
  const points = Object.entries(lanes)
    .map(([min, count]) => ({ min: Number(min), count }))
    .filter((point) => Number.isFinite(point.min) && point.min >= 0)
    .sort((a, b) => a.min - b.min)
  const ranges: LaneRange[] = []
  if (points.length === 0 || (points[0] && points[0].min > 0)) {
    ranges.push({ count: 1, min: 0, max: points[0]?.min ?? Number.POSITIVE_INFINITY })
  }
  points.forEach((point, i) => {
    ranges.push({
      count: sanitizeCount(point.count),
      min: point.min,
      max: points[i + 1]?.min ?? Number.POSITIVE_INFINITY,
    })
  })
  return ranges
}

/** The range that applies to a container cross size. Sizes below every breakpoint use 1 lane. */
export function resolveLaneRange(lanes: Lanes, crossSize: number): LaneRange {
  const ranges = laneRanges(lanes)
  const size = Number.isFinite(crossSize) && crossSize > 0 ? crossSize : 0
  for (let i = ranges.length - 1; i >= 0; i--) {
    const range = ranges[i] as LaneRange
    if (size >= range.min) return range
  }
  return ranges[0] as LaneRange
}

/** Lane count for a container cross size. */
export function resolveLaneCount(lanes: Lanes, crossSize: number): number {
  return resolveLaneRange(lanes, crossSize).count
}

/**
 * Cross size at which lane ends are compared for placement. It depends only
 * on the lane range, never on the actual container size, so items keep their
 * lane while the container resizes within a range and the server can
 * pre-compute the layout of every range.
 *
 * Bounded ranges use their midpoint, the open top range its lower bound, and a
 * fixed lane count `DEFAULT_REFERENCE_CROSS_SIZE`.
 */
export function referenceCrossSize(range: LaneRange): number {
  if (range.max === Number.POSITIVE_INFINITY) {
    return range.min > 0 ? range.min : DEFAULT_REFERENCE_CROSS_SIZE
  }
  return (range.min + range.max) / 2
}

/** Size of one lane along the cross axis. Never negative. */
export function laneSize(crossSize: number, count: number, gap: number, padding: number): number {
  const size = (crossSize - 2 * padding - (count - 1) * gap) / count
  return Number.isFinite(size) && size > 0 ? size : 0
}
