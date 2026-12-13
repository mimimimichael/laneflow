import type { Key } from '../layout/types.ts'

export interface ImpressionOptions {
  /** Milliseconds an item must stay visible. Default 1000. */
  minTime?: number | undefined
  /** Share of an item, from 0 to 1, that must be visible. Default 0.5. */
  minShare?: number | undefined
}

/** An item that was seen. */
export interface Impression<T> {
  item: T
  key: Key
  index: number
  slot: number
  /** True if this was a loop repetition, not the item's first appearance in the sequence. */
  repeat: boolean
  /** Milliseconds the item had been visible when the impression was reported. */
  duration: number
}

/** Visibility of one rendered slot. */
export interface Sighting<T> {
  item: T
  key: Key
  index: number
  slot: number
  cycle: number
  /** Visible share of the item, 0 to 1. */
  share: number
}

export interface ImpressionTracker<T> {
  /**
   * Records what is visible at `now` and reports impressions that became
   * due. Returns the time at which the next impression can become due, or
   * `Infinity`.
   */
  update(now: number, sightings: Iterable<Sighting<T>>, hidden: boolean): number
}

/**
 * Tracks continuous visible periods per slot. A slot is reported once per
 * period, when it has been visible enough for long enough. Hidden documents
 * end every period.
 */
export function createImpressionTracker<T>(
  getOptions: () => ImpressionOptions | undefined,
  report: (impression: Impression<T>) => void,
): ImpressionTracker<T> {
  // Slot -> start of its current visible period, and whether it was reported.
  const periods = new Map<number, { since: number; reported: boolean }>()
  return {
    update(now, sightings, hidden) {
      const minTime = getOptions()?.minTime ?? 1000
      const minShare = getOptions()?.minShare ?? 0.5
      let next = Number.POSITIVE_INFINITY
      const seen = new Set<number>()
      if (!hidden) {
        for (const sighting of sightings) {
          if (!(sighting.share >= minShare)) continue
          seen.add(sighting.slot)
          let period = periods.get(sighting.slot)
          if (!period) {
            period = { since: now, reported: false }
            periods.set(sighting.slot, period)
          }
          if (period.reported) continue
          const duration = now - period.since
          if (duration >= minTime) {
            period.reported = true
            const { item, key, index, slot, cycle } = sighting
            report({ item, key, index, slot, repeat: cycle !== 0, duration })
          } else next = Math.min(next, period.since + minTime)
        }
      }
      for (const slot of periods.keys()) if (!seen.has(slot)) periods.delete(slot)
      return next
    },
  }
}
