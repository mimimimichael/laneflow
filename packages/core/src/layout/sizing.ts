/** Largest pixel value accepted for sizes, gaps and padding; larger values are clamped. */
export const MAX_PIXELS = 1e9

/** Aspect ratios are clamped to this range to keep positions finite. */
export const MIN_ASPECT_RATIO = 1e-4
export const MAX_ASPECT_RATIO = 1e4

/** Clamps a pixel value to `[0, MAX_PIXELS]`; non-finite values become 0. */
export function clampPixels(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.min(value, MAX_PIXELS)
}

/** Clamps a valid aspect ratio to `[MIN_ASPECT_RATIO, MAX_ASPECT_RATIO]`. */
export function clampAspectRatio(value: number): number {
  return Math.min(MAX_ASPECT_RATIO, Math.max(MIN_ASPECT_RATIO, value))
}

/** True for a finite number greater than zero. */
export function isValidAspectRatio(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/** True for a finite number of zero or more. */
export function isValidExtra(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

/**
 * Main-axis size of an item: the lane size scaled by the aspect ratio, plus
 * the extra pixels. In vertical lanes the main axis is the height, so the
 * lane width is divided by the ratio; in horizontal lanes it is the width,
 * so the lane height is multiplied by it.
 */
export function mainScale(aspectRatio: number, vertical: boolean): number {
  return vertical ? 1 / aspectRatio : aspectRatio
}
