<script lang="ts" generics="T">
import {
  type CellInfo,
  createLaneFlow,
  type EndReachedContext,
  type ExtraContext,
  type LaneFlow as Flow,
  type FlowAnchor,
  type FlowSnapshot,
  type Impression,
  type Key,
  type LaneFlowOptions,
  type LayoutWarning,
  type ScrollToItemOptions,
} from '@laneflow/core'
import { renderServerLayout } from '@laneflow/core/server'
import { mount, onMount, type Snippet, unmount } from 'svelte'
import Cell from './Cell.svelte'
import type { LaneFlowProps } from './types.ts'

let {
  item,
  items,
  getKey,
  getAspectRatio,
  getExtra,
  getLabel,
  lanes,
  gap,
  padding,
  direction,
  loop,
  placement,
  exhausted,
  overscan,
  scroller,
  wheel,
  endThreshold,
  onEndReached,
  drift,
  label,
  announce,
  onImpression,
  impressions,
  initialAnchor,
  onWarning,
  rem,
  serverCount = 24,
  id,
  class: className,
  style,
  ...rest
}: LaneFlowProps<T> = $props()

interface CellProps<T> {
  state: { item: T; info: CellInfo }
  render: Snippet<[T, CellInfo]>
}

interface Entry<T> {
  el: HTMLElement
  props: CellProps<T>
  instance: Record<string, unknown>
}

/** Options passed to the runtime only when they change by value, not by identity. */
const VALUE_KEYS = ['lanes', 'drift', 'impressions', 'announce'] as const
const PLAIN_KEYS = [
  'items',
  'gap',
  'padding',
  'direction',
  'loop',
  'placement',
  'exhausted',
  'overscan',
  'scroller',
  'wheel',
  'endThreshold',
  'label',
  'rem',
] as const
/** Accessors and callbacks whose presence alone matters to the runtime. */
const OPTIONAL_KEYS = ['getExtra', 'getLabel', 'onEndReached', 'onImpression'] as const

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Approximate cell info for server rendering, where sizes are left to CSS. */
const serverInfo = (index: number, key: Key): CellInfo => ({
  key,
  index,
  slot: index,
  cycle: 0,
  lane: -1,
  width: 0,
  height: 0,
  hydrating: false,
})

let root: HTMLDivElement | undefined = $state()
let flow: Flow<T> | undefined
let anchor: FlowAnchor | undefined
let pausedState = $state(false)
let hydrated = $state(false)
// The last end request, so a reactivation does not repeat it for the same items.
let ended: { items: readonly T[]; result: unknown } | null = null
// One mounted Svelte component per cell the runtime created.
const cells = new Map<HTMLElement, Entry<T>>()

// Accessors and callbacks keep one identity for the runtime and always call the latest prop.
const stable = {
  getKey: (value: T, index: number) => getKey(value, index),
  getAspectRatio: (value: T, index: number) => getAspectRatio(value, index),
  getExtra: (value: T, index: number, context: ExtraContext) =>
    getExtra?.(value, index, context) ?? 0,
  getLabel: (value: T, index: number) => getLabel?.(value, index),
  onEndReached: (context: EndReachedContext) => {
    const current = items
    if (ended && ended.items === current) return ended.result
    const result = onEndReached?.(context)
    const entry = { items: current, result }
    ended = entry
    // A failed request may be repeated, as in the runtime.
    ;(result as Promise<unknown> | undefined)?.then?.(undefined, () => {
      if (ended === entry) ended = null
    })
    return result
  },
  onImpression: (impression: Impression<T>) => onImpression?.(impression),
  onWarning: (warning: LayoutWarning) => {
    if (onWarning) onWarning(warning)
    else if (typeof console !== 'undefined') console.warn(`[laneflow] ${warning.message}`)
  },
}

const snapshot = (): Record<string, unknown> => ({
  items,
  gap,
  padding,
  direction,
  loop,
  placement,
  exhausted,
  overscan,
  scroller,
  wheel,
  endThreshold,
  label,
  rem,
  lanes,
  drift,
  impressions,
  announce,
  getExtra,
  getLabel,
  onEndReached,
  onImpression,
})

let applied: Record<string, unknown> | undefined

const renderCell = (el: HTMLElement, next: T, info: CellInfo): void => {
  const existing = cells.get(el)
  if (existing) {
    existing.props.state.item = next
    existing.props.state.info = info
    return
  }
  const props = $state<CellProps<T>>({
    state: { item: next, info },
    render: item as unknown as Snippet<[T, CellInfo]>,
  })
  const instance = mount(Cell as never, {
    target: el,
    props: props as unknown as Record<string, unknown>,
  }) as Record<string, unknown>
  cells.set(el, { el, props, instance })
}

const releaseCell = (el: HTMLElement): void => {
  const entry = cells.get(el)
  if (!entry) return
  cells.delete(el)
  void unmount(entry.instance as never)
}

function start(): void {
  const element = root
  if (!element || flow) return
  applied = snapshot()
  flow = createLaneFlow<T>(element, {
    items,
    gap,
    padding,
    direction,
    loop,
    placement,
    exhausted,
    overscan,
    scroller,
    wheel,
    endThreshold,
    label,
    rem,
    announce,
    lanes,
    drift,
    impressions,
    initialAnchor: anchor ?? initialAnchor,
    getKey: stable.getKey,
    getAspectRatio: stable.getAspectRatio,
    getExtra: getExtra ? stable.getExtra : undefined,
    getLabel: getLabel ? stable.getLabel : undefined,
    onEndReached: onEndReached ? stable.onEndReached : undefined,
    onImpression: onImpression ? stable.onImpression : undefined,
    onWarning: stable.onWarning,
    hydrate: false,
    render: renderCell,
    release: releaseCell,
  })
  if (pausedState) flow.pause()
  hydrated = true
}

function stop(): void {
  if (!flow) return
  pausedState = flow.paused
  anchor = flow.getAnchor() ?? anchor
  flow.destroy()
  flow = undefined
  for (const entry of cells.values()) void unmount(entry.instance as never)
  cells.clear()
}

onMount(() => {
  start()
  return stop
})

// Pass changed props to the runtime; accessors and callbacks keep their identity.
$effect(() => {
  const next = snapshot()
  if (!flow || !applied) return
  const prev = applied
  const changes: Partial<LaneFlowOptions<T>> = {}
  for (const key of PLAIN_KEYS) {
    if (prev[key] !== next[key]) (changes as Record<string, unknown>)[key] = next[key]
  }
  for (const key of VALUE_KEYS) {
    if (!same(prev[key], next[key])) (changes as Record<string, unknown>)[key] = next[key]
  }
  for (const key of OPTIONAL_KEYS) {
    if (!prev[key] !== !next[key]) {
      ;(changes as Record<string, unknown>)[key] = next[key] ? stable[key] : undefined
    }
  }
  applied = next
  if (Object.keys(changes).length > 0) flow.update(changes)
})

// A changed item snippet re-renders the mounted cells in place.
$effect(() => {
  const render = item
  for (const entry of cells.values()) {
    entry.props.render = render as unknown as Snippet<[T, CellInfo]>
  }
})

export function pause(): void {
  pausedState = true
  flow?.pause()
}

export function resume(): void {
  pausedState = false
  flow?.resume()
}

const paused: boolean = $derived(pausedState)

export { paused }

export function scrollTo(
  target: { key: Key } | { index: number },
  options?: ScrollToItemOptions,
): boolean {
  return flow?.scrollTo(target, options) ?? false
}

export function getAnchor(): FlowAnchor | undefined {
  return flow?.getAnchor() ?? anchor
}

export function inspect(): FlowSnapshot {
  if (!flow) throw new Error('[laneflow] The flow is not mounted.')
  return flow.inspect()
}

// Server markup: the first items, laid out by CSS, until the runtime takes over.
const uid = $props.id()
const server = $derived.by(() => {
  if (hydrated || serverCount <= 0) return undefined
  return renderServerLayout(items, {
    getKey,
    getAspectRatio,
    getExtra,
    getLabel,
    lanes,
    gap,
    padding,
    direction,
    placement,
    loop,
    rem,
    drift,
    scroller,
    label,
    exhausted,
    id: id ?? uid,
    count: serverCount,
  })
})
const showServer = $derived(server !== undefined)
</script>

{#if showServer && server}
  <!-- The CSS is generated from numbers and a sanitized id, never from user content. -->
  {@html `<style>${server.css}</style>`}
{/if}
<div
  bind:this={root}
  class={className}
  style={style}
  {...rest}
  {...(showServer && server ? server.rootAttributes : {})}
>
  {#if showServer && server}
    <div {...server.contentAttributes}>
      {#each server.cells as cell (cell.key)}
        <div {...cell.attributes}>
          {@render item(cell.item, serverInfo(cell.index, cell.key))}
        </div>
      {/each}
    </div>
  {/if}
</div>
