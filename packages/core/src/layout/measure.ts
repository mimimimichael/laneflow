import { isDev } from './env.ts'
import { isValidLaneCount, MAX_LANES } from './lanes.ts'
import { clampAspectRatio, clampPixels, isValidAspectRatio, isValidExtra } from './sizing.ts'
import type { Key, LayoutOptions, LayoutWarning } from './types.ts'

/** Validated sizing inputs of one item. */
export interface Measure {
  aspectRatio: number
  extra: number
}

export type Warn = (warning: LayoutWarning) => void

/** Reports each distinct warning once, to `onWarning` or, in development, the console. */
export function createWarn(getOptions: () => { onWarning?: Warn | undefined }): Warn {
  const warned = new Set<string>()
  return (warning) => {
    const id = `${warning.code}:${String(warning.key ?? warning.message)}`
    if (warned.has(id)) return
    warned.add(id)
    const onWarning = getOptions().onWarning
    if (onWarning) onWarning(warning)
    else if (isDev()) console.warn(`[laneflow] ${warning.message}`)
  }
}

export function validateLanes<T>(options: LayoutOptions<T>, warn: Warn): void {
  const config = options.lanes ?? 1
  const counts = typeof config === 'number' ? [config] : Object.values(config)
  for (const count of counts) {
    if (!isValidLaneCount(count)) {
      warn({
        code: 'invalid-lane-count',
        message: `Lane count ${String(count)} is not a number from 1 to ${MAX_LANES}; clamping it.`,
      })
    }
  }
}

/** Reads and validates an item's aspect ratio and extra, falling back with a warning. */
export function readMeasure<T>(
  options: LayoutOptions<T>,
  item: T,
  index: number,
  key: Key,
  warn: Warn,
): Measure {
  let aspectRatio = options.getAspectRatio(item, index)
  if (!isValidAspectRatio(aspectRatio)) {
    warn({
      code: 'invalid-aspect-ratio',
      key,
      index,
      message: `Item "${String(key)}" has aspect ratio ${String(aspectRatio)}; expected a finite number greater than 0. Using 1.`,
    })
    aspectRatio = 1
  }
  let fixed = options.getExtra ? options.getExtra(item, index, { rem: options.rem ?? 16 }) : 0
  if (!isValidExtra(fixed)) {
    warn({
      code: 'invalid-extra',
      key,
      index,
      message: `Item "${String(key)}" has extra ${String(fixed)}; expected a finite number of 0 or more. Using 0.`,
    })
    fixed = 0
  }
  return { aspectRatio: clampAspectRatio(aspectRatio), extra: clampPixels(fixed) }
}
