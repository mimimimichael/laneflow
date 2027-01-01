// Declarative option metadata of the custom element, without DOM access, so
// tests can compare it with the option catalog in Node.
import type { LaneFlowOptions, Lanes } from '../index.ts'

type Options<T> = LaneFlowOptions<T>
export type OptionKey = keyof Options<unknown>

/** Every runtime option, as a property of the same name on the element. */
export const OPTION_KEYS: readonly OptionKey[] = [
  'items',
  'render',
  'release',
  'getKey',
  'getAspectRatio',
  'getExtra',
  'getLabel',
  'rem',
  'lanes',
  'gap',
  'padding',
  'direction',
  'loop',
  'placement',
  'overscan',
  'scroller',
  'wheel',
  'exhausted',
  'endThreshold',
  'onEndReached',
  'drift',
  'label',
  'announce',
  'onImpression',
  'impressions',
  'initialAnchor',
  'hydrate',
  'onWarning',
]

/** Options compared by value, so equal objects written inline cause no update. */
export const VALUE_KEYS: ReadonlySet<OptionKey> = new Set<OptionKey>([
  'lanes',
  'drift',
  'impressions',
  'announce',
  'initialAnchor',
])

/** Options read only when the flow starts. */
export const START_KEYS: ReadonlySet<OptionKey> = new Set<OptionKey>(['initialAnchor', 'hydrate'])

type Parse = (value: string | null) => unknown
const text: Parse = (value) => value ?? undefined
const number: Parse = (value) => (value === null ? undefined : Number(value))
const flag: Parse = (value) => (value === null ? undefined : true)
/** `"3"`, or breakpoints as `min:count` pairs: `"0:1 600:2 900:3"`. */
const lanes: Parse = (value) => {
  if (value === null) return undefined
  if (!value.includes(':')) return Number(value)
  const out: Record<number, number> = {}
  for (const pair of value.trim().split(/[\s,]+/)) {
    const [min, count] = pair.split(':')
    out[Number(min)] = Number(count)
  }
  return out as Lanes
}

/** Attributes for options that are strings, numbers or booleans. */
export const ATTRIBUTES: Record<string, [OptionKey, Parse]> = {
  direction: ['direction', text],
  placement: ['placement', text],
  lanes: ['lanes', lanes],
  gap: ['gap', number],
  padding: ['padding', number],
  loop: ['loop', flag],
  exhausted: ['exhausted', flag],
  drift: ['drift', flag],
  label: ['label', text],
  overscan: ['overscan', number],
  scroller: ['scroller', text],
  wheel: ['wheel', text],
  'end-threshold': ['endThreshold', number],
  announce: ['announce', flag],
}
