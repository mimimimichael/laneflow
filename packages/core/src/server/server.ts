import { type DriftOptions, isUniform } from '../drift/drift.ts'
import { laneRanges, referenceCrossSize } from '../layout/lanes.ts'
import { createLayout } from '../layout/layout.ts'
import { clampPixels } from '../layout/sizing.ts'
import { TERMS, type WithTerms } from '../layout/terms.ts'
import type { Key, LayoutOptions } from '../layout/types.ts'

export interface ServerOptions<T> extends LayoutOptions<T> {
  /** Number of items rendered into the HTML. Default 24. */
  count?: number | undefined
  /** Identifies the flow in the page, to scope its CSS. Default `'lf'`. */
  id?: string | undefined
  /** Must match the client's `scroller`. Default `'self'`. */
  scroller?: 'self' | 'window' | undefined
  /** Must match the client's `drift`, which decides the placement. */
  drift?: DriftOptions | boolean | undefined
  /** Accessible name of the feed. */
  label?: string | undefined
  /** Accessible name of each item, such as its title. Must match the client's `getLabel`. */
  getLabel?: ((item: T, index: number) => string | undefined) | undefined
  /** Must match the client's `exhausted`. */
  exhausted?: boolean | undefined
  /**
   * Element name of the root in `renderToHtml`. Default `'div'`; use the
   * custom element's name, such as `'lane-flow'`, for `@laneflow/core/element`.
   */
  tagName?: string | undefined
}

function labelOf<T>(options: ServerOptions<T>, item: T, index: number): Record<string, string> {
  const label = options.getLabel?.(item, index)
  return label ? { 'aria-label': label } : {}
}

export interface ServerCell<T> {
  item: T
  index: number
  key: Key
  /** Attributes for the cell element, a `div`. */
  attributes: Record<string, string>
}

/** Everything needed to render a flow's first screen on the server. */
export interface ServerLayout<T> {
  /** CSS that positions every server-rendered item for every lane count. */
  css: string
  /** Attributes for the element the client will pass to `createLaneFlow`. */
  rootAttributes: Record<string, string>
  /** Attributes for the content element, a `div` inside the root. */
  contentAttributes: Record<string, string>
  cells: ServerCell<T>[]
}

const DEFAULT_GAP = 16

/** A number as a CSS literal: fixed notation, no exponent, trailing zeros trimmed. */
const num = (value: number): string => {
  const fixed = value.toFixed(6)
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed
}

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * Computes the server output of a flow: the first items with CSS that
 * positions them exactly for every lane count, using container queries, so
 * the browser shows the right layout before any script runs and the client
 * runtime takes over without a shift. The output is static: drift, looping
 * and loading start on the client.
 */
export function renderServerLayout<T>(
  items: readonly T[],
  options: ServerOptions<T>,
): ServerLayout<T> {
  // Restricted to characters that are safe in attributes and CSS selectors.
  const id = (options.id ?? 'lf').replace(/[^\w-]/g, '_')
  // Missing (`null` or `undefined`) entries take no slot; `index` stays the caller's.
  const present: { item: T; index: number }[] = []
  const wanted = Math.max(0, Math.floor(options.count ?? 24))
  for (let index = 0; index < items.length && present.length < wanted; index++) {
    const item = items[index]
    if (item != null) present.push({ item, index })
  }
  const count = present.length
  const vertical = (options.direction ?? 'vertical') === 'vertical'
  const win = options.scroller === 'window' && vertical
  const gap = clampPixels(options.gap ?? DEFAULT_GAP)
  const padding = clampPixels(options.padding ?? 0)
  const drift = options.drift === true ? {} : options.drift === false ? undefined : options.drift
  const placement = options.placement ?? (isUniform(drift) ? 'balanced' : 'round-robin')
  // The first items with their gaps, so the layout passes the caller's indices to callbacks.
  const first = items.slice(0, (present.at(-1)?.index ?? -1) + 1)

  const root = `[data-laneflow="${id}"]`
  const content = `${root}>[data-laneflow-content]`
  const main = vertical ? 'height' : 'width'
  const cross = vertical ? 'width' : 'height'
  const unit = vertical ? 'cqi' : 'cqb'
  const css: string[] = [
    win
      ? `${root}{position:relative;overflow:clip;overflow-anchor:none;container-type:inline-size}`
      : `${root}{position:absolute;inset:0;overflow-anchor:none;overflow-x:${vertical ? 'hidden' : 'auto'};overflow-y:${vertical ? 'auto' : 'hidden'};container-type:${vertical ? 'inline-size' : 'size'}}`,
    `${content}{position:relative;contain:strict;${cross}:100%}`,
    `${content}>[data-laneflow-slot]{position:absolute;inset-inline-start:0;top:0;contain:strict}`,
    // Right-to-left pages count x from the right, like the runtime.
    `${content}{--lf-x:1}${root}:dir(rtl)>[data-laneflow-content]{--lf-x:-1}`,
  ]

  for (const range of laneRanges(options.lanes ?? 1)) {
    const layout = createLayout<T>({ ...options, placement, loop: false }) as ReturnType<
      typeof createLayout<T>
    > &
      WithTerms
    layout.setItems(first)
    layout.setCrossSize(referenceCrossSize(range))
    const lanes = layout.laneCount
    const size = `var(--lf-s)`
    const rules: string[] = [
      `${content}{--lf-s:max(0px,calc((100${unit} - ${num(2 * padding + (lanes - 1) * gap)}px) / ${lanes}))}`,
    ]
    const ends = new Map<number, string>()
    for (let slot = 0; slot < count; slot++) {
      const t = layout[TERMS](slot)
      if (!t) continue
      const start = `calc(${num(padding)}px + ${size} * ${num(t.a)} + ${num(t.b)}px)`
      const across = `calc(${num(padding)}px + ${t.lane} * (${size} + ${num(gap)}px))`
      const extent = `calc(${size} * ${num(t.scale)} + ${num(t.extra)}px)`
      const [x, y] = vertical ? [across, start] : [start, across]
      rules.push(
        `${content}>[data-laneflow-slot="${slot}"]{transform:translate(calc(var(--lf-x) * ${x}),${y});${cross}:${size};${main}:${extent}}`,
      )
      ends.set(
        t.lane,
        `calc(${num(2 * padding)}px + ${size} * ${num(t.a + t.scale)} + ${num(t.b + t.extra)}px)`,
      )
    }
    const extents = [...ends.values()]
    rules.push(
      `${content}{${main}:${extents.length ? `max(${extents.join(',')})` : `${num(2 * padding)}px`}}`,
    )
    const axis = vertical ? 'width' : 'height'
    const conditions = [
      range.min > 0 ? `(${axis} >= ${num(range.min)}px)` : '',
      range.max < Number.POSITIVE_INFINITY ? `(${axis} < ${num(range.max)}px)` : '',
    ].filter(Boolean)
    css.push(
      conditions.length
        ? `@container ${conditions.join(' and ')}{${rules.join('')}}`
        : rules.join(''),
    )
  }

  const setSize = options.exhausted
    ? String(items.reduce((n: number, item) => (item == null ? n : n + 1), 0))
    : '-1'
  return {
    css: css.join('\n'),
    rootAttributes: { 'data-laneflow': id },
    contentAttributes: {
      'data-laneflow-content': '',
      role: 'feed',
      // An empty feed that may still receive items is busy, not empty.
      'aria-busy': String(count === 0 && !options.exhausted),
      ...(options.label ? { 'aria-label': options.label } : {}),
    },
    cells: present.map(({ item, index }, slot) => {
      const key = options.getKey(item, index)
      return {
        item,
        index,
        key,
        attributes: {
          'data-laneflow-slot': String(slot),
          // Lets the client check that it takes over the same item.
          'data-laneflow-key': String(key),
          role: 'article',
          'aria-posinset': String(slot + 1),
          'aria-setsize': setSize,
          tabindex: '0',
          ...labelOf(options, item, index),
        },
      }
    }),
  }
}

const attributes = (attrs: Record<string, string>): string =>
  Object.entries(attrs)
    .map(([name, value]) => (value === '' ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`))
    .join('')

/**
 * Renders a flow's first screen to an HTML string: a `<style>` element and
 * the root element with the first items. `renderItem` returns each item's
 * inner HTML; escape untrusted content yourself. Pass the root element to
 * `createLaneFlow` on the client to take over.
 */
export function renderToHtml<T>(
  items: readonly T[],
  options: ServerOptions<T>,
  renderItem: (item: T, index: number) => string,
): string {
  const out = renderServerLayout(items, options)
  // Restricted to valid element names; a custom element is a block, as the runtime expects.
  const tag = /^[a-z][\w-]*$/i.test(options.tagName ?? '') ? (options.tagName as string) : 'div'
  const display = tag.includes('-') ? `:where(${tag}){display:block}` : ''
  const cells = out.cells
    .map((cell) => `<div${attributes(cell.attributes)}>${renderItem(cell.item, cell.index)}</div>`)
    .join('')
  return `<style>${display}${out.css}</style><${tag}${attributes(out.rootAttributes)}><div${attributes(out.contentAttributes)}>${cells}</div></${tag}>`
}
